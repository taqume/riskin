// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

error Unauthorized();
error InvalidTerms();
error StaleQuote();
error SlippageExceeded();
error LimitExceeded();
error InvalidNonce();
error FundingClosed();
error CapacityExceeded();
error AlreadyClaimed();
error WrongState();

contract TestAsset is ERC20 {
    address immutable factory;
    uint8 immutable precision;

    constructor(string memory symbol_, uint8 units) ERC20(symbol_, symbol_) {
        factory = msg.sender;
        precision = units;
    }

    function decimals() public view override returns (uint8) {
        return precision;
    }

    function mint(address to, uint256 amount) external {
        if (msg.sender != factory) revert Unauthorized();
        _mint(to, amount);
    }
}

// Isolated two-token inventory. The caller, route and recipient cannot be selected by the signer.
contract Market {
    using SafeERC20 for IERC20;
    address public immutable vault;
    IERC20 public immutable usdc;
    IERC20 public immutable mon;
    uint256 public immutable end;
    uint256 public immutable terminal;

    constructor(address v, IERC20 cash, IERC20 base, uint256 until, bool up) {
        vault = v;
        usdc = cash;
        mon = base;
        end = until;
        terminal = up ? 1500000 : 500000;
    }

    function price() public view returns (uint256) {
        return block.timestamp < end ? 1e6 : terminal;
    }

    function quote(bool buy, uint256 amount) public view returns (uint256) {
        return buy ? Math.mulDiv(amount, 1e18, price()) : Math.mulDiv(amount, price(), 1e18);
    }

    function swap(bool buy, uint256 amount, uint256 minOut, uint256 deadline) external returns (uint256 out) {
        if (msg.sender != vault) revert Unauthorized();
        if (block.timestamp > deadline || (buy && block.timestamp >= end)) revert StaleQuote();
        out = quote(buy, amount);
        if (minOut == 0 || out < minOut) revert SlippageExceeded();
        (IERC20 input, IERC20 output) = buy ? (usdc, mon) : (mon, usdc);
        input.safeTransferFrom(vault, address(this), amount);
        output.safeTransfer(vault, out);
    }
}
