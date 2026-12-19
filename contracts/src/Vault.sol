// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import "./Market.sol";
import {Economy} from "./Economy.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

struct Rules {
    uint256 maxBuy;
    uint256 maxSell;
    uint256 dailyBudget;
    uint256 dailyTrades;
    uint256 slippageBps;
}

struct Terms {
    uint256 startsAt;
    uint256 endsAt;
    uint256 minTotal;
    uint256 maxTotal;
    uint256 minWallet;
    uint256 maxWallet;
    uint256 collateral;
    uint256 lossBps;
    uint256 feeBps;
    uint256 feeCapBps;
    bool up;
}

struct Agent {
    address owner;
    uint256 agentId;
    bytes32 version;
    string name;
    Rules rules;
}
enum State {
    FUNDING,
    ACTIVE,
    PAUSED,
    REVOKED,
    CANCELLED,
    SETTLEMENT_PENDING,
    SETTLED
}

contract Vault is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address immutable factory;
    address public immutable executor;
    uint256 immutable chain;
    Agent private agent;
    Terms private terms;
    Market public market;
    IERC20 public usdc;
    IERC20 public mon;
    bool public personal;
    bool private sharedMarket;
    bytes32 public policyHash;

    struct Ledger {
        State state;
        uint256 total;
        uint256 cash;
        uint256 base;
        uint256 value;
        uint256 lossPaid;
        uint256 leaderFees;
        uint256 bondDue;
        uint256 remaining;
        uint256 nonce;
        uint256 day;
        uint256 spent;
        uint256 trades;
    }
    Ledger private book;
    mapping(address => uint256) public deposited;
    mapping(address => bool) public claimed;
    event CollateralLocked(address indexed owner, uint256 amount);
    event Joined(address indexed wallet, uint256 amount);
    event JoinCancelled(address indexed wallet, uint256 amount);
    event Status(State state, uint256 total);
    event SwapExecuted(uint256 indexed nonce, bool buy, uint256 amountIn, uint256 amountOut, bytes32 indexed decision);
    event RoundSettled(uint256 total, uint256 value, uint256 lossPaid, uint256 bondReturn);
    event Claimed(address indexed recipient, uint256 gross, uint256 cover, uint256 fee, uint256 net);
    event LeaderPaid(address indexed recipient, uint256 bond, uint256 fees);
    event Withdrawn(address indexed owner, uint256 cash, uint256 base);
    event CloseFailed();

    constructor(address signer) {
        factory = msg.sender;
        executor = signer;
        chain = block.chainid;
    }
    modifier onlyOwner() {
        if (msg.sender != agent.owner) revert Unauthorized();
        _;
    }

    function initialize(Agent calldata a, Terms calldata t, Market m, bool individual) external {
        if (msg.sender != factory || address(market) != address(0)) revert Unauthorized();
        agent = a;
        terms = t;
        market = m;
        sharedMarket = m.vault() == address(0);
        personal = individual;
        usdc = m.usdc();
        mon = m.mon();
        policyHash = keccak256(abi.encode(chain, address(this), a, t, m, executor, usdc, mon, individual));
        if (individual) _state(State.PAUSED);
        else emit CollateralLocked(a.owner, t.collateral);
    }

    function info() external view returns (Agent memory, Terms memory, Ledger memory) {
        return (agent, terms, book);
    }

    function state() external view returns (State) {
        return book.state;
    }

    function _state(State s) private {
        book.state = s;
        emit Status(s, book.total);
    }

    function deposit(uint256 amount) external onlyOwner nonReentrant {
        if (!personal || block.timestamp >= terms.endsAt || amount == 0 || book.cash + amount > terms.maxTotal) {
            revert InvalidTerms();
        }
        book.cash += amount;
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        emit Joined(msg.sender, amount);
    }

    function start() external onlyOwner {
        if (
            !personal || block.timestamp >= terms.endsAt || (book.cash == 0 && book.base == 0)
                || book.state == State.ACTIVE
        ) {
            revert WrongState();
        }
        ++book.nonce;
        _state(State.ACTIVE);
    }

    function pause() external onlyOwner {
        if (!personal || book.state != State.ACTIVE) revert WrongState();
        ++book.nonce;
        _state(State.PAUSED);
    }

    function revoke() external onlyOwner {
        if (!personal) revert WrongState();
        ++book.nonce;
        _state(State.REVOKED);
    }

    function withdraw() external onlyOwner nonReentrant {
        if (!personal || book.state != State.REVOKED) revert WrongState();
        uint256 cash = book.cash;
        uint256 base = book.base;
        book.cash = 0;
        book.base = 0;
        if (cash > 0) usdc.safeTransfer(msg.sender, cash);
        if (base > 0) mon.safeTransfer(msg.sender, base);
        emit Withdrawn(msg.sender, cash, base);
    }

    function _funding() private view {
        if (personal || book.state != State.FUNDING || block.timestamp >= terms.startsAt) revert FundingClosed();
    }

    function join(uint256 amount) external nonReentrant {
        _funding();
        if (msg.sender == agent.owner) revert Unauthorized();
        uint256 next = deposited[msg.sender] + amount;
        if (amount == 0 || next < terms.minWallet || next > terms.maxWallet || book.total + amount > terms.maxTotal) {
            revert CapacityExceeded();
        }
        deposited[msg.sender] = next;
        book.total += amount;
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        emit Joined(msg.sender, amount);
    }

    function cancelJoin() external nonReentrant {
        _funding();
        uint256 amount = deposited[msg.sender];
        if (amount == 0) revert WrongState();
        delete deposited[msg.sender];
        book.total -= amount;
        usdc.safeTransfer(msg.sender, amount);
        emit JoinCancelled(msg.sender, amount);
    }

    function activate() public {
        if (personal || book.state != State.FUNDING || block.timestamp < terms.startsAt) revert WrongState();
        if (book.total < terms.minTotal || block.timestamp >= terms.endsAt) {
            book.bondDue = terms.collateral;
            book.remaining = book.total;
            book.value = book.total;
            _state(State.CANCELLED);
        } else {
            book.cash = book.total;
            _state(State.ACTIVE);
        }
    }

    function executeSwap(bool buy, uint256 amount, uint256 minOut, uint256 deadline, uint256 nonce, bytes32 decision)
        external
        nonReentrant
    {
        if (msg.sender != executor || block.chainid != chain) revert Unauthorized();
        if (book.state != State.ACTIVE || block.timestamp < terms.startsAt || block.timestamp >= terms.endsAt) {
            revert WrongState();
        }
        if (nonce != book.nonce) revert InvalidNonce();
        if (deadline < block.timestamp || deadline > block.timestamp + 120) revert StaleQuote();
        Rules memory r = agent.rules;
        if (book.day != block.timestamp / 1 days) {
            book.day = block.timestamp / 1 days;
            book.spent = 0;
            book.trades = 0;
        }
        if (amount == 0 || book.trades >= r.dailyTrades) revert LimitExceeded();
        if (buy) {
            if (amount > r.maxBuy || amount > book.cash || book.spent + amount > r.dailyBudget) revert LimitExceeded();
            book.spent += amount;
        } else if (amount > r.maxSell || amount > book.base || (!sharedMarket && amount % 1e12 != 0)) {
            revert LimitExceeded();
        }
        if (!sharedMarket && !personal && !terms.up && (buy ? book.base + amount * 1e12 : book.base - amount) == 1e12) {
            revert LimitExceeded();
        }
        uint256 expected = market.quote(buy, amount);
        if (minOut == 0 || minOut < Math.mulDiv(expected, 10000 - r.slippageBps, 10000, Math.Rounding.Ceil)) {
            revert SlippageExceeded();
        }
        ++book.trades;
        ++book.nonce;
        uint256 out = _swap(buy, amount, minOut, deadline);
        // V3 base is not rounded to six decimals. Keep enough for a nonzero cash exit,
        // and cap aggregate inventory so that a full unwind fits the AMM depth bound.
        if (sharedMarket && (book.base > 9000e18 || (book.base != 0 && book.base < 2e12))) revert LimitExceeded();
        emit SwapExecuted(nonce, buy, amount, out, decision);
    }

    function _swap(bool buy, uint256 amount, uint256 minOut, uint256 deadline) private returns (uint256 out) {
        (IERC20 input, IERC20 output) = buy ? (usdc, mon) : (mon, usdc);
        uint256 beforeIn = input.balanceOf(address(this));
        uint256 beforeOut = output.balanceOf(address(this));
        if (buy) book.cash -= amount;
        else book.base -= amount;
        input.forceApprove(address(market), amount);
        out = market.swap(buy, amount, minOut, deadline);
        if (
            beforeIn - input.balanceOf(address(this)) != amount || output.balanceOf(address(this)) - beforeOut != out
                || out < minOut
        ) revert SlippageExceeded();
        if (buy) book.base += out;
        else book.cash += out;
    }

    // A failed unwind reverts its own transfers, leaving a retryable closing state.
    function unwind() external {
        if (msg.sender != address(this)) revert Unauthorized();
        uint256 amount = book.base;
        uint256 out = _swap(false, amount, market.quote(false, amount), block.timestamp);
        emit SwapExecuted(book.nonce, false, amount, out, bytes32(0));
    }

    function close() external nonReentrant {
        if (personal || block.timestamp < terms.endsAt) revert WrongState();
        if (book.state == State.FUNDING) {
            activate();
            return;
        }
        if (book.state == State.ACTIVE) _state(State.SETTLEMENT_PENDING);
        if (book.state != State.SETTLEMENT_PENDING) revert WrongState();
        if (book.base != 0) {
            try this.unwind() {}
            catch {
                emit CloseFailed();
                return;
            }
        }
        book.value = book.cash;
        book.cash = 0;
        book.lossPaid = Economy.loss(book.total, book.value, terms.collateral, terms.lossBps);
        book.bondDue = terms.collateral - book.lossPaid;
        book.remaining = book.value + book.lossPaid;
        _state(State.SETTLED);
        emit RoundSettled(book.total, book.value, book.lossPaid, book.bondDue);
    }

    function previewClaim(address wallet) public view returns (uint256 amount, uint256 fee, uint256 cover) {
        if (book.state == State.CANCELLED) return (deposited[wallet], 0, 0);
        if (book.state != State.SETTLED) revert WrongState();
        return Economy.share(book.total, book.value, book.lossPaid, deposited[wallet], terms.feeBps);
    }

    function claimFor(address wallet) external nonReentrant {
        if (claimed[wallet] || deposited[wallet] == 0) revert AlreadyClaimed();
        (uint256 amount, uint256 fee, uint256 cover) = previewClaim(wallet);
        claimed[wallet] = true;
        book.remaining -= amount + fee;
        book.leaderFees += fee;
        if (amount > 0) usdc.safeTransfer(wallet, amount);
        emit Claimed(wallet, amount + fee - cover, cover, fee, amount);
    }

    function claimLeader() external onlyOwner nonReentrant {
        uint256 bond = book.bondDue;
        uint256 fees = book.leaderFees;
        if (bond + fees == 0) revert WrongState();
        book.bondDue = 0;
        book.leaderFees = 0;
        usdc.safeTransfer(agent.owner, bond + fees);
        emit LeaderPaid(agent.owner, bond, fees);
    }
}
