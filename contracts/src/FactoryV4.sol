// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import "./Factory.sol";

interface IV2Factory {
    function createPair(address, address) external returns (address);
}

interface IV2Pair {
    function mint(address) external returns (uint256);
    function getReserves() external view returns (uint112, uint112, uint32);
    function swap(uint256, uint256, address, bytes calldata) external;
}

/// One immutable Uniswap V2 pair. The vault is always the recipient.
contract PairAdapter is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public constant vault = address(0);
    Factory private immutable registry;
    IERC20 public immutable usdc;
    IERC20 public immutable mon;
    IV2Pair public immutable pair;
    bool private immutable cashFirst;
    mapping(address => bool) public registered;

    constructor(IERC20 cash, IERC20 base, IV2Pair venue) {
        registry = Factory(msg.sender);
        usdc = cash;
        mon = base;
        pair = venue;
        cashFirst = address(cash) < address(base);
    }

    function register(address v) external {
        if (msg.sender != address(registry)) revert Unauthorized();
        registered[v] = true;
    }

    function reserves() public view returns (uint256 cash, uint256 base) {
        (uint112 a, uint112 b,) = pair.getReserves();
        return cashFirst ? (a, b) : (b, a);
    }

    function price() external view returns (uint256) {
        (uint256 cash, uint256 base) = reserves();
        return cash * 1e18 / base;
    }

    function quote(bool buy, uint256 amount) public view returns (uint256 out) {
        (uint256 cash, uint256 base) = reserves();
        (uint256 x, uint256 y) = buy ? (cash, base) : (base, cash);
        if (amount == 0 || amount > x / 100) revert LimitExceeded();
        uint256 net = amount * 997;
        out = net * y / (x * 1000 + net);
        if (out == 0 || out >= y) revert SlippageExceeded();
        checkBand(buy ? cash + amount : cash - out, buy ? base - out : base + amount);
    }

    function checkBand(uint256 cash, uint256 base) private pure {
        if (cash * 1e18 < base * 1e6 || cash * 1e18 > base * 1050000) revert SlippageExceeded();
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
        (buy ? usdc : mon).safeTransferFrom(msg.sender, address(pair), amount);
        bool firstOut = buy != cashFirst;
        pair.swap(firstOut ? out : 0, firstOut ? 0 : out, msg.sender, "");
        (uint256 cash, uint256 base) = reserves();
        checkBand(cash, base);
    }
}

contract FactoryV4 is Factory {
    IV2Factory public immutable dex;
    IV2Pair public immutable pair;
    PairAdapter public immutable amm;

    constructor(address signer, bytes memory creation) Factory(signer) {
        // @uniswap/v2-core 1.0.1 UniswapV2Factory. No fee administrator.
        if (keccak256(creation) != 0x8716c49c3c982e1d8b8beaab0a95d88cc5ec06681dded0f951fa1f3059c1e32a) {
            revert InvalidTerms();
        }
        bytes memory init = abi.encodePacked(creation, abi.encode(address(0)));
        address venue;
        assembly ("memory-safe") { venue := create(0, add(init, 32), mload(init)) }
        if (venue == address(0)) revert InvalidTerms();
        dex = IV2Factory(venue);
        pair = IV2Pair(dex.createPair(address(usdc), address(mon)));
        usdc.mint(address(pair), 1_000_000e6);
        mon.mint(address(pair), 1_000_000e18);
        pair.mint(address(0));
        amm = new PairAdapter(usdc, mon, pair);
    }

    function _market(Vault v, Terms memory) internal override returns (Market) {
        amm.register(address(v));
        return Market(address(amm));
    }
}
