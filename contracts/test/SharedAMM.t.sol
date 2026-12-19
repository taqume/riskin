// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import "./Vault.t.sol";
import "../src/FactoryV3.sol";

contract SharedAMMTest is Fixture {
    SharedAMM market;

    function setUp() public override {
        vm.warp(start - 300);
        FactoryV3 factory = new FactoryV3(bot);
        f = factory;
        market = factory.amm();
        u = f.usdc();
        f.faucet();
        u.approve(address(f), 200e6);
        p = f.create("Wave", bytes32(uint256(1)), Rules(400e6, 400e18, 400e6, 3, 50), end, 0);
        u.approve(address(p), 500e6);
        p.deposit(500e6);
        p.start();
    }

    function trade(Vault target, bool buyBase, uint256 amount, uint256 nonce) internal returns (uint256 out) {
        out = market.quote(buyBase, amount);
        vm.prank(bot);
        target.executeSwap(buyBase, amount, out, block.timestamp, nonce, bytes32(nonce + 1));
        require(f.usdc().allowance(address(target), address(market)) == 0);
        require(f.mon().allowance(address(target), address(market)) == 0);
        require(market.reserveCash() == u.balanceOf(address(market)));
        require(market.reserveBase() == f.mon().balanceOf(address(market)));
    }

    function testFuzzTwoDirections(uint96 seed) external {
        uint256 amount = 3 + uint256(seed) % 399e6;
        uint256 k = market.reserveCash() * market.reserveBase();
        uint256 out = trade(p, true, amount, 1);
        require(market.price() >= 1e6 && out < amount * 1e12 && market.reserveCash() * market.reserveBase() >= k);
        require(f.mon().balanceOf(address(p)) == out);
        uint256 cash = trade(p, false, out, 2);
        require(cash < amount && u.balanceOf(address(p)) == 500e6 - amount + cash);
        require(market.reserveCash() * market.reserveBase() >= k);
    }

    function testRestrictions() external {
        uint256 quote = market.quote(true, 100e6);
        vm.expectRevert(Unauthorized.selector);
        market.swap(true, 100e6, quote, block.timestamp);
        vm.expectRevert(Unauthorized.selector);
        p.executeSwap(true, 100e6, quote, block.timestamp, 1, 0);
        vm.prank(bot);
        vm.expectRevert(SlippageExceeded.selector);
        p.executeSwap(true, 100e6, quote * 99 / 100, block.timestamp, 1, 0);
        vm.prank(bot);
        vm.expectRevert(LimitExceeded.selector);
        p.executeSwap(true, 401e6, 1, block.timestamp, 1, 0);
        uint256 amount = trade(p, true, 100e6, 1);
        vm.prank(bot);
        vm.expectRevert(InvalidNonce.selector);
        p.executeSwap(true, 100e6, quote, block.timestamp, 1, 0);
        uint256 sellQuote = market.quote(false, amount - 1);
        vm.prank(bot);
        vm.expectRevert(LimitExceeded.selector);
        p.executeSwap(false, amount - 1, sellQuote, block.timestamp, 2, 0);
        vm.prank(bot);
        vm.expectRevert(Unauthorized.selector);
        p.withdraw();
        p.revoke();
        vm.prank(bot);
        vm.expectRevert(WrongState.selector);
        p.executeSwap(true, 100e6, quote, block.timestamp, 3, 0);
        p.withdraw();
        require(f.mon().balanceOf(address(this)) == amount);
    }

    function testPoolActualCashAndPending() external {
        open(true);
        require(address(p.market()) == address(v.market()));
        uint256 out = trade(v, true, 400e6, 0);
        require(u.balanceOf(address(v)) == 800e6);
        require(market.quote(true, 400e6) < out);
        vm.warp(end);
        uint256 realized = 600e6 + market.quote(false, out);
        require(realized < 1000e6);
        vm.mockCallRevert(address(market), abi.encodeWithSelector(SharedAMM.swap.selector), bytes("no liquidity"));
        v.close();
        require(v.state() == State.SETTLEMENT_PENDING && f.mon().balanceOf(address(v)) == out);
        vm.clearMockedCalls();
        v.close();
        (,, Vault.Ledger memory l) = v.info();
        require(l.value == realized && l.lossPaid == (1000e6 - realized) * 2000 / 10000);
        require(l.bondDue + l.lossPaid == 200e6 && l.base == 0);
        (uint256 due,,) = v.previewClaim(a);
        v.claimFor(a);
        require(u.balanceOf(a) == 1900e6 + due);
        v.claimFor(b);
        v.claimFor(c);
        uint256 before = u.balanceOf(address(this));
        v.claimLeader();
        require(u.balanceOf(address(this)) == before + l.bondDue);
    }

    function largeBuyer(uint256 id) internal returns (Vault buyer) {
        buyer = f.create("Depth", bytes32(id), Rules(10000e6, 9000e18, 10000e6, 3, 50), end, 0);
        for (uint256 i; i < 5; i++) {
            f.faucet();
        }
        u.approve(address(buyer), 10000e6);
        buyer.deposit(10000e6);
        buyer.start();
    }

    function testIndependentCircuitBreakersAndDonation() external {
        uint256 q = market.quote(true, 100e6);
        u.transfer(address(market), 100e6);
        require(market.quote(true, 100e6) == q);
        vm.expectRevert(Unauthorized.selector);
        market.register(address(this));
        vm.expectRevert(LimitExceeded.selector);
        market.quote(true, 10001e6);
        Vault first = largeBuyer(2);
        uint256 excessive = market.quote(true, 10000e6);
        vm.prank(bot);
        vm.expectRevert(LimitExceeded.selector);
        first.executeSwap(true, 10000e6, excessive, block.timestamp, 1, 0);
        require(market.reserveCash() == 1_000_000e6);
        for (uint256 i; i < 3; i++) {
            Vault buyer = i == 0 ? first : largeBuyer(i + 2);
            q = market.quote(true, 8000e6);
            vm.prank(bot);
            buyer.executeSwap(true, 8000e6, q, block.timestamp, 1, 0);
        }
        vm.expectRevert(SlippageExceeded.selector);
        market.quote(true, 1000e6);
    }

    function testProfitFromOtherVaultAndActualFee() external {
        open(false);
        uint256 amount = trade(v, true, 400e6, 0);
        trade(largeBuyer(2), true, 5000e6, 1);
        uint256 cash = 600e6 + market.quote(false, amount);
        require(cash > 1000e6);
        vm.warp(end);
        v.close();
        (,, Vault.Ledger memory l) = v.info();
        require(l.value == cash && l.lossPaid == 0 && l.bondDue == 200e6);
        (uint256 due, uint256 fee, uint256 cover) = v.previewClaim(c);
        require(cover == 0 && fee > 0 && due + fee == cash / 2);
        v.claimFor(c);
        require(u.balanceOf(c) == 1500e6 + due);
        uint256 before = u.balanceOf(address(this));
        v.claimLeader();
        require(u.balanceOf(address(this)) == before + 200e6 + fee);
    }

    function testPausedExpiredAndLockedCollateral() external {
        p.pause();
        vm.prank(bot);
        vm.expectRevert(WrongState.selector);
        p.executeSwap(true, 100e6, 1, block.timestamp, 2, 0);
        open(false);
        vm.warp(end);
        vm.prank(bot);
        vm.expectRevert(WrongState.selector);
        v.executeSwap(true, 100e6, 1, block.timestamp, 0, 0);
        v.close();
        require(u.balanceOf(address(v)) == 1200e6);
    }
}
