// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import "./Factory.sol";

/// Single test pair. The only base supply is permanent project inventory minted at deployment.
/// No redemption, liquidity owner, router, reserve sync, price setter or donation-based pricing.
contract SharedAMM is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address private immutable factory;
    IERC20 public immutable usdc;
    IERC20 public immutable mon;
    // Zero identifies a shared venue to Vault.initialize instead of a single authorized vault.
    address public constant vault = address(0);
    uint256 public constant FEE_BPS = 30;
    uint256 public reserveCash = 1_000_000e6;
    uint256 public reserveBase = 1_000_000e18;
    mapping(address => bool) public registered;

    event Swap(address indexed caller, bool buy, uint256 amountIn, uint256 amountOut, uint256 cash, uint256 base);

    constructor(IERC20 cash, IERC20 base) {
        factory = msg.sender;
        usdc = cash;
        mon = base;
    }

    function register(address participant) external {
        if (msg.sender != factory) revert Unauthorized();
        registered[participant] = true;
    }

    function price() external view returns (uint256) {
        return Math.mulDiv(reserveCash, 1e18, reserveBase);
    }

    function quote(bool buy, uint256 amount) public view returns (uint256 out) {
        (uint256 x, uint256 y) = buy ? (reserveCash, reserveBase) : (reserveBase, reserveCash);
        if (amount == 0 || amount > x / 100) revert LimitExceeded();
        uint256 effective = amount * (10000 - FEE_BPS);
        out = Math.mulDiv(effective, y, x * 10000 + effective);
        if (out == 0 || out >= y) revert SlippageExceeded();
        // Immutable bootstrap band, independent of the executor's requested minimum.
        // Buying raises spot; selling lowers it. No external tMON supply can be minted.
        if (buy) {
            if ((x + amount) * 1e18 > (y - out) * 1050000) revert SlippageExceeded();
        } else if ((y - out) * 1e18 < (x + amount) * 1e6) {
            revert SlippageExceeded();
        }
    }

    function swap(bool buy, uint256 amount, uint256 minOut, uint256 deadline)
        external
        nonReentrant
        returns (uint256 out)
    {
        if (!registered[msg.sender]) revert Unauthorized();
        if (block.timestamp > deadline) revert StaleQuote();
        out = quote(buy, amount);
        if (minOut == 0 || out < minOut) revert SlippageExceeded();
        (IERC20 input, IERC20 output) = buy ? (usdc, mon) : (mon, usdc);
        if (buy) {
            reserveCash += amount;
            reserveBase -= out;
        } else {
            reserveBase += amount;
            reserveCash -= out;
        }
        input.safeTransferFrom(msg.sender, address(this), amount);
        output.safeTransfer(msg.sender, out);
        if (usdc.balanceOf(address(this)) < reserveCash || mon.balanceOf(address(this)) < reserveBase) {
            revert SlippageExceeded();
        }
        emit Swap(msg.sender, buy, amount, out, reserveCash, reserveBase);
    }
}

contract FactoryV3 is Factory {
    SharedAMM public immutable amm;

    constructor(address signer) Factory(signer) {
        amm = new SharedAMM(usdc, mon);
        usdc.mint(address(amm), amm.reserveCash());
        mon.mint(address(amm), amm.reserveBase());
    }

    function _market(Vault v, Terms memory) internal override returns (Market) {
        amm.register(address(v));
        return Market(address(amm));
    }
}
