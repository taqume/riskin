// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

library Economy {
    function minimumCollateral(uint256 capacity, uint256 bps) internal pure returns (uint256) {
        return Math.mulDiv(capacity, bps, 10000, Math.Rounding.Ceil);
    }

    function loss(uint256 p, uint256 v, uint256 bond, uint256 bps) internal pure returns (uint256) {
        return v >= p ? 0 : Math.min(bond, Math.mulDiv(p - v, bps, 10000));
    }

    function share(uint256 p, uint256 v, uint256 paid, uint256 q, uint256 bps)
        internal
        pure
        returns (uint256 claim, uint256 fee, uint256 cover)
    {
        uint256 gross = Math.mulDiv(v, q, p);
        cover = Math.mulDiv(paid, q, p);
        if (gross > q) fee = Math.mulDiv(gross - q, bps, 10000);
        claim = gross + cover - fee;
    }
}
