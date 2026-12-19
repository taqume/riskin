// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import "./Vault.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";

contract Factory {
    using SafeERC20 for IERC20;
    TestAsset public immutable usdc;
    TestAsset public immutable mon;
    Vault public immutable template;
    address public immutable executor;
    uint256 public constant ECONOMY_VERSION = 2;
    uint256 constant CAP = 1_000_000e6;
    uint256 public agentCount;
    address[] public vaults;
    mapping(address => bool) public isPersonal;
    mapping(uint256 => Vault) public current;
    mapping(uint256 => mapping(bytes32 => address)) public versions;
    event VaultCreated(
        address indexed vault,
        address indexed owner,
        uint256 indexed agentId,
        bytes32 version,
        bytes32 policyHash,
        bool personal
    );

    constructor(address signer) {
        if ((block.chainid != 31337 && block.chainid != 10143) || signer == address(0) || signer == msg.sender) {
            revert InvalidTerms();
        }
        executor = signer;
        usdc = new TestAsset("tUSDC", 6);
        mon = new TestAsset("tMON", 18);
        template = new Vault(signer);
    }

    function faucet() external {
        usdc.mint(msg.sender, 2000e6);
    }

    function count() external view returns (uint256) {
        return vaults.length;
    }

    function create(string calldata name, bytes32 version, Rules calldata rules, uint256 endsAt, uint256 existing)
        external
        returns (Vault v)
    {
        if (
            msg.sender == executor || bytes(name).length == 0 || bytes(name).length > 32 || version == 0
                || endsAt <= block.timestamp || rules.maxBuy == 0 || rules.maxSell == 0
                || rules.maxBuy > rules.dailyBudget || rules.dailyTrades == 0 || rules.slippageBps > 500
        ) revert InvalidTerms();
        if (existing > agentCount || versions[existing][version] != address(0)) revert InvalidTerms();
        if (existing == 0) existing = ++agentCount;
        else if (owners[existing] != msg.sender) revert Unauthorized();
        owners[existing] = msg.sender;
        Terms memory t;
        t.startsAt = block.timestamp;
        t.endsAt = endsAt;
        t.maxTotal = CAP;
        v = _deploy(Agent(msg.sender, existing, version, name, rules), t, true);
        versions[existing][version] = address(v);
        isPersonal[address(v)] = true;
    }
    mapping(uint256 => address) public owners;

    function publish(Vault source, Terms calldata t) external returns (Vault v) {
        if (!isPersonal[address(source)]) revert Unauthorized();
        (Agent memory a,,) = source.info();
        if (a.owner != msg.sender) revert Unauthorized();
        if (
            t.startsAt <= block.timestamp || t.endsAt <= t.startsAt || t.minTotal == 0 || t.minTotal > t.maxTotal
                || t.maxTotal > CAP || t.minWallet == 0 || t.minWallet > t.maxWallet || t.maxWallet > t.maxTotal
                || t.collateral == 0 || t.collateral > CAP || t.lossBps == 0 || t.lossBps > 10000
                || t.feeBps > t.lossBps || t.collateral < Economy.minimumCollateral(t.maxTotal, t.lossBps)
                || t.feeBps > t.feeCapBps || t.feeCapBps > 10000
        ) revert InvalidTerms();
        Vault last = current[a.agentId];
        if (address(last) != address(0) && last.state() != State.SETTLED && last.state() != State.CANCELLED) {
            revert WrongState();
        }
        v = _deploy(a, t, false);
        current[a.agentId] = v;
        IERC20(address(usdc)).safeTransferFrom(msg.sender, address(v), t.collateral);
    }

    function _deploy(Agent memory a, Terms memory t, bool individual) private returns (Vault v) {
        v = Vault(Clones.clone(address(template)));
        Market m = _market(v, t);
        v.initialize(a, t, m, individual);
        vaults.push(address(v));
        emit VaultCreated(address(v), a.owner, a.agentId, a.version, v.policyHash(), individual);
    }

    function _market(Vault v, Terms memory t) internal virtual returns (Market m) {
        m = new Market(address(v), usdc, mon, t.endsAt, t.up);
        // At price 1, even full utilization cannot exceed CAP base. Reserve final proceeds at 1.50.
        mon.mint(address(m), CAP * 1e12);
        usdc.mint(address(m), CAP * 3 / 2);
    }
}
