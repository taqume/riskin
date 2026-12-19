// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import "../src/Economy.sol";

interface Vm {
    function etch(address, bytes calldata) external;
    function readFile(string calldata) external view returns (string memory);
    function parseJson(string calldata) external pure returns (bytes memory);
    function projectRoot() external view returns (string memory);
    function prank(address) external;
    function warp(uint256) external;
    function expectRevert() external;
    function expectRevert(bytes4) external;
    function chainId(uint256) external;
    function mockCallRevert(address, bytes calldata, bytes calldata) external;
    function clearMockedCalls() external;
}

abstract contract Test {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
}

contract EconomyTest is Test {
    function testSharedVectors() external view {
        string memory file = vm.readFile(string.concat(vm.projectRoot(), "/../packages/shared/vectors.json"));
        uint256[][] memory rows = abi.decode(vm.parseJson(file), (uint256[][]));
        require(rows.length == 8);
        uint256[3] memory amounts = [uint256(100), 400, 500];
        for (uint256 i; i < rows.length; i++) {
            uint256[] memory r = rows[i];
            uint256 paid = Economy.loss(1000e6, r[0] * 1e6, 200e6, 2000);
            require(paid == r[6] * 1e6 && 200e6 - paid == r[5] * 1e6);
            uint256 fees;
            for (uint256 j; j < 3; j++) {
                (uint256 claim, uint256 fee,) = Economy.share(1000e6, r[0] * 1e6, paid, amounts[j] * 1e6, 2000);
                require(claim == r[j + 1] * 1e6);
                fees += fee;
            }
            require(fees == r[4] * 1e6);
        }
    }

    function testFuzzConservation(uint96 a, uint96 b, uint96 c, uint128 value, uint96 bond, uint16 r, uint16 f)
        external
        pure
    {
        uint256[3] memory q = [uint256(a) + 1, uint256(b) + 1, uint256(c) + 1];
        uint256 p = q[0] + q[1] + q[2];
        uint256 paid = Economy.loss(p, value, bond, r % 10001);
        require(paid <= bond && paid <= (p > value ? p - value : 0));
        uint256 sum;
        for (uint256 i; i < 3; i++) {
            (uint256 amount, uint256 fee, uint256 cover) = Economy.share(p, value, paid, q[i], f % 10001);
            require(cover <= paid && (value > p || fee == 0));
            sum += amount + fee;
        }
        uint256 dust = uint256(value) + paid - sum;
        require(dust < 6 && sum + bond - paid + dust == uint256(value) + bond);
    }

    function testFuzzValidBacking(uint96 a, uint96 b, uint96 spare, uint96 extra, uint128 seed, uint16 r, uint16 f)
        external
        pure
    {
        uint256 p = uint256(a) + b + 2;
        uint256 capacity = p + spare;
        uint256 rate = 1 + r % 10000;
        uint256 feeRate = f % (rate + 1);
        uint256 bond = Economy.minimumCollateral(capacity, rate) + extra;
        uint256 value = seed % (2 * p + 1);
        uint256 paid = Economy.loss(p, value, bond, rate);
        require(p <= capacity && bond * 10000 >= capacity * rate && feeRate <= rate);
        require(paid <= bond && paid == (p > value ? (p - value) * rate / 10000 : 0));
        (uint256 one, uint256 feeOne,) = Economy.share(p, value, paid, uint256(a) + 1, feeRate);
        (uint256 two, uint256 feeTwo,) = Economy.share(p, value, paid, uint256(b) + 1, feeRate);
        uint256 dust = value + paid - one - two - feeOne - feeTwo;
        require(dust < 4 && one + two + feeOne + feeTwo + (bond - paid) + dust == value + bond);
    }

    function testExactCeiling() external pure {
        require(Economy.minimumCollateral(1001, 2000) == 201);
        require(Economy.minimumCollateral(type(uint256).max, 10000) == type(uint256).max);
        require(Economy.loss(1001, 0, 201, 2000) == 200);
    }
}
