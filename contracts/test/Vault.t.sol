// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import "./Economy.t.sol";
import "../src/Factory.sol";

abstract contract Fixture is Test {
    Factory f;
    Vault p;
    Vault v;
    TestAsset u;
    address constant bot = address(101);
    address constant a = address(102);
    address constant b = address(103);
    address constant c = address(104);
    uint256 constant start = 100000;
    uint256 constant end = start + 180;

    function setUp() public virtual {
        vm.warp(start - 300);
        f = new Factory(bot);
        u = f.usdc();
        f.faucet();
        u.approve(address(f), 200e6);
        p = f.create("Wave", bytes32(uint256(1)), Rules(400e6, 400e18, 400e6, 3, 50), end, 0);
    }

    function terms(bool up) internal pure returns (Terms memory) {
        return Terms(start, end, 300e6, 1000e6, 25e6, 500e6, 200e6, 2000, 2000, 3000, up);
    }

    function fund(address who, uint256 amount) internal {
        vm.prank(who);
        f.faucet();
        vm.prank(who);
        u.approve(address(v), amount);
        vm.prank(who);
        v.join(amount);
    }

    function open(bool up) internal {
        v = f.publish(p, terms(up));
        fund(a, 100e6);
        fund(b, 400e6);
        fund(c, 500e6);
        vm.warp(start);
        v.activate();
    }

    function buy(uint256 amount, uint256 nonce) internal {
        vm.prank(bot);
        v.executeSwap(true, amount, amount * 1e12, block.timestamp + 10, nonce, bytes32(uint256(123)));
    }
}

contract CallbackToken is ERC20 {
    constructor() ERC20("hook", "hook") {}

    function transfer(address to, uint256 amount) public override returns (bool) {
        (bool ok, bytes memory errorData) = msg.sender.call(abi.encodeCall(Vault.claimFor, (address(103))));
        require(!ok && keccak256(errorData) == keccak256(abi.encodeWithSignature("ReentrancyGuardReentrantCall()")));
        return super.transfer(to, amount);
    }
}

contract VaultTest is Fixture {
    function testReentrantPayment() external {
        open(true);
        buy(400e6, 0);
        vm.warp(end);
        v.close();
        vm.etch(address(u), address(new CallbackToken()).code);
        v.claimFor(a);
        require(v.claimed(a) && !v.claimed(b));
        require(u.balanceOf(a) == 2016e6);
    }

    function testUtcResetAndTradeCount() external {
        u.approve(address(p), 500e6);
        Vault vault = f.create("Daily", bytes32(uint256(77)), Rules(100e6, 100e18, 100e6, 2, 0), start + 2 days, 0);
        u.approve(address(vault), 500e6);
        vault.deposit(500e6);
        vault.start();
        vm.prank(bot);
        vault.executeSwap(true, 100e6, 100e18, block.timestamp, 1, 0);
        vm.prank(bot);
        vault.executeSwap(false, 50e18, 50e6, block.timestamp, 2, 0);
        vm.prank(bot);
        vm.expectRevert(LimitExceeded.selector);
        vault.executeSwap(false, 50e18, 50e6, block.timestamp, 3, 0);
        vm.warp(2 days);
        vm.prank(bot);
        vault.executeSwap(true, 100e6, 100e18, block.timestamp, 3, 0);
        (,, Vault.Ledger memory l) = vault.info();
        require(l.trades == 1 && l.spent == 100e6);
    }

    function testDustNotPaidToLastOrLeader() external {
        v = f.publish(p, terms(true));
        fund(a, 100e6 + 1);
        fund(b, 400e6);
        fund(c, 499e6);
        vm.warp(start);
        v.activate();
        buy(3, 0);
        vm.warp(end);
        v.close();
        v.claimFor(a);
        v.claimFor(b);
        v.claimFor(c);
        v.claimLeader();
        require(u.balanceOf(address(v)) == 1);
    }

    function testFuzzSettlement(bool up, bool reverse) external {
        open(up);
        vm.expectRevert(LimitExceeded.selector);
        buy(401e6, 0);
        buy(400e6, 0);
        vm.expectRevert(InvalidNonce.selector);
        buy(1e6, 0);
        vm.warp(end);
        vm.expectRevert(WrongState.selector);
        buy(1e6, 1);
        vm.prank(a);
        v.close();
        v.claimLeader();
        address first = reverse ? c : a;
        v.claimFor(first);
        vm.expectRevert(AlreadyClaimed.selector);
        v.claimFor(first);
        v.claimFor(b);
        v.claimFor(reverse ? a : c);
        if (up) v.claimLeader();
        uint256 ratio = up ? 116 : 84;
        require(u.balanceOf(a) == 1900e6 + ratio * 1e6);
        require(u.balanceOf(b) == 1600e6 + ratio * 4e6);
        require(u.balanceOf(c) == 1500e6 + ratio * 5e6);
        require(u.balanceOf(address(this)) == (up ? 2040e6 : 1960e6));
        require(u.balanceOf(address(v)) == 0 && f.mon().balanceOf(address(v)) == 0);
    }

    function testLimitsAndRetry() external {
        open(false);
        vm.expectRevert(Unauthorized.selector);
        v.executeSwap(true, 1e6, 1e18, start, 0, 0);
        vm.prank(bot);
        vm.expectRevert(SlippageExceeded.selector);
        v.executeSwap(true, 1e6, 1, start, 0, 0);
        vm.prank(bot);
        vm.expectRevert(StaleQuote.selector);
        v.executeSwap(true, 1e6, 1e18, start - 1, 0, 0);
        vm.expectRevert(LimitExceeded.selector);
        buy(1, 0);
        buy(400e6, 0);
        vm.prank(bot);
        v.executeSwap(false, 1e18, 1e6, start, 1, 0);
        vm.expectRevert(LimitExceeded.selector);
        buy(1e6, 2);
        vm.warp(end);
        vm.mockCallRevert(address(v.market()), abi.encodeWithSelector(Market.swap.selector), bytes("offline"));
        v.close();
        require(v.state() == State.SETTLEMENT_PENDING);
        vm.expectRevert(WrongState.selector);
        v.claimFor(a);
        vm.expectRevert(WrongState.selector);
        v.claimLeader();
        vm.clearMockedCalls();
        v.close();
        require(v.state() == State.SETTLED);
    }

    function testFundingRulesAndTime() external {
        v = f.publish(p, terms(false));
        vm.expectRevert(Unauthorized.selector);
        v.join(100e6);
        fund(a, 100e6);
        vm.prank(a);
        v.cancelJoin();
        require(v.deposited(a) == 0);
        fund(a, 500e6);
        fund(b, 499e6);
        vm.prank(b);
        vm.expectRevert(CapacityExceeded.selector);
        v.join(2e6);
        vm.prank(c);
        vm.expectRevert(CapacityExceeded.selector);
        v.join(25e6);
        vm.warp(start);
        vm.prank(a);
        vm.expectRevert(FundingClosed.selector);
        v.cancelJoin();
        vm.prank(c);
        vm.expectRevert(FundingClosed.selector);
        v.join(25e6);
        vm.warp(end);
        v.close();
        require(v.state() == State.CANCELLED);
        v.claimFor(a);
        v.claimFor(b);
        v.claimLeader();
    }

    function testMinimum() external {
        v = f.publish(p, terms(false));
        fund(a, 100e6);
        vm.warp(start);
        v.activate();
        require(v.state() == State.CANCELLED);
        v.claimFor(a);
        v.claimLeader();
        require(u.balanceOf(a) == 2000e6 && u.balanceOf(address(this)) == 2000e6);
    }

    function testNoTradeDonationAndFailedTransfer() external {
        open(true);
        require(u.transfer(address(v), 77e6));
        vm.warp(end);
        v.close();
        vm.mockCallRevert(address(u), abi.encodeWithSelector(IERC20.transfer.selector), bytes("fail"));
        vm.expectRevert();
        v.claimFor(a);
        require(!v.claimed(a));
        vm.clearMockedCalls();
        v.claimFor(a);
        v.claimFor(b);
        v.claimFor(c);
        v.claimLeader();
        require(u.balanceOf(address(v)) == 77e6);
    }

    function testPersonalAndVersion() external {
        u.approve(address(p), 100e6);
        p.deposit(100e6);
        p.start();
        vm.prank(a);
        vm.expectRevert(Unauthorized.selector);
        p.withdraw();
        p.pause();
        vm.prank(bot);
        vm.expectRevert(WrongState.selector);
        p.executeSwap(true, 1e6, 1e18, start, 1, 0);
        p.revoke();
        p.start();
        vm.prank(bot);
        vm.expectRevert(InvalidNonce.selector);
        p.executeSwap(true, 1e6, 1e18, block.timestamp, 1, 0);
        vm.prank(bot);
        p.executeSwap(true, 1e6, 1e18, block.timestamp, 4, 0);
        p.revoke();
        p.withdraw();
        require(f.mon().balanceOf(address(this)) == 1e18);
        v = f.publish(p, terms(true));
        bytes32 hash = v.policyHash();
        Vault next = f.create("New", bytes32(uint256(2)), Rules(1, 2, 3, 4, 5), end, 1);
        require(address(next) != address(p) && v.policyHash() == hash);
        vm.expectRevert(WrongState.selector);
        f.publish(next, terms(false));
    }

    function testUnbackedTermsRejected() external {
        Terms memory t = terms(false);
        t.lossBps = 1000;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t.lossBps = 3000;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t.lossBps = 10001;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t.lossBps = 0;
        t.feeBps = 0;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t = terms(false);
        t.collateral = 0;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t.collateral = 100e6;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t.collateral = 200e6 - 1;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t.collateral = 200e6;
        t.maxTotal++;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        require(f.count() == 1 && u.balanceOf(address(this)) == 2000e6);
        t.collateral++;
        u.approve(address(f), t.collateral);
        v = f.publish(p, t);
        require(u.balanceOf(address(v)) == 200e6 + 1);
    }

    function testExcessLockedUntilCloseAndNeverTraded() external {
        Terms memory t = terms(false);
        t.feeBps = 0;
        t.collateral = 250e6;
        u.approve(address(f), t.collateral);
        v = f.publish(p, t);
        bytes32 original = v.policyHash();
        Vault other = f.create("Other", bytes32(uint256(9)), Rules(400e6, 400e18, 400e6, 3, 50), end, 0);
        vm.expectRevert();
        f.publish(other, t);
        require(u.balanceOf(address(v)) == 250e6 && f.count() == 3);
        fund(a, 300e6);
        vm.warp(start);
        v.activate();
        vm.expectRevert(WrongState.selector);
        v.claimLeader();
        vm.expectRevert(LimitExceeded.selector);
        buy(300e6 + 1, 0);
        buy(300e6, 0);
        require(u.balanceOf(address(v)) == 250e6);
        vm.warp(end);
        v.close();
        (Agent memory ag, Terms memory locked, Vault.Ledger memory l) = v.info();
        require(
            original == v.policyHash() && ag.version == bytes32(uint256(1))
                && keccak256(abi.encode(locked)) == keccak256(abi.encode(t))
        );
        require(l.lossPaid == 30e6 && l.bondDue == 220e6);
        v.claimFor(a);
        v.claimLeader();
        require(u.balanceOf(address(this)) == 1970e6 && u.balanceOf(address(v)) == 0);
    }

    function testInvalidTerms() external {
        Terms memory t = terms(true);
        t.feeBps = 3001;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t = terms(true);
        t.minTotal = 1001e6;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t = terms(true);
        t.startsAt = end;
        vm.expectRevert(InvalidTerms.selector);
        f.publish(p, t);
        t = terms(true);
        t.collateral = 201e6;
        vm.expectRevert();
        f.publish(p, t);
        require(f.count() == 1 && u.balanceOf(address(this)) == 2000e6);
        vm.chainId(143);
        vm.expectRevert(InvalidTerms.selector);
        new Factory(bot);
    }

    function testNoArbitraryRouteOrCollateral() external {
        open(true);
        vm.prank(bot);
        (bool ok,) = address(v).call(abi.encodeCall(IERC20.transfer, (a, 1)));
        require(!ok);
        Market m = v.market();
        vm.prank(bot);
        vm.expectRevert(Unauthorized.selector);
        m.swap(true, 1, 1, start);
        vm.prank(bot);
        vm.expectRevert(Unauthorized.selector);
        v.unwind();
        vm.expectRevert(WrongState.selector);
        v.revoke();
        vm.expectRevert(WrongState.selector);
        v.withdraw();
    }
}

contract Handler is Test {
    Vault public v;

    constructor(Vault target) {
        v = target;
    }

    function trade(uint96 seed, bool buy) external {
        (,, Vault.Ledger memory l) = v.info();
        if (l.state != State.ACTIVE || l.trades >= 3) return;
        uint256 available = buy ? Math.min(l.cash, 400e6 - l.spent) : l.base / 1e12;
        if (available == 0) return;
        uint256 n = 1 + seed % available;
        vm.prank(address(101));
        v.executeSwap(buy, buy ? n : n * 1e12, buy ? n * 1e12 : n, block.timestamp, l.nonce, 0);
    }

    function finish() external {
        if (v.state() == State.ACTIVE) {
            vm.warp(100180);
            v.close();
        }
    }

    function claim() external {
        if (v.state() == State.SETTLED && !v.claimed(address(102))) v.claimFor(address(102));
    }
}

contract AccountingInvariant is Fixture {
    address[] targets;

    function targetContracts() external view returns (address[] memory) {
        return targets;
    }

    function setUp() public override {
        super.setUp();
        open(true);
        targets.push(address(new Handler(v)));
    }

    function invariantBalances() external view {
        (,, Vault.Ledger memory l) = v.info();
        require(l.spent <= 400e6 && l.trades <= 3);
        uint256 held = l.state == State.ACTIVE ? l.cash + 200e6 : l.remaining + l.bondDue + l.leaderFees;
        require(u.balanceOf(address(v)) == held && f.mon().balanceOf(address(v)) == l.base);
    }
}
