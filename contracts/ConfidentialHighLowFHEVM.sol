// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint8, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Confidential High-Low Duel for Zama FHEVM on Sepolia
/// @notice Two players submit encrypted card ranks (1-13). The contract compares
/// ciphertexts and stores only an encrypted winner code: 0 = tie, 1 = player A,
/// 2 = player B. Card ranks are never revealed by this contract.
contract ConfidentialHighLowFHEVM is ZamaEthereumConfig {
    struct Game {
        address playerA;
        address playerB;
        euint8 rankA;
        euint8 rankB;
        euint8 winnerCode;
        bool joined;
        bool settled;
    }

    uint256 public nextGameId = 1;
    mapping(uint256 => Game) private games;

    event GameCreated(uint256 indexed gameId, address indexed playerA);
    event GameJoined(uint256 indexed gameId, address indexed playerB);
    event GameSettled(uint256 indexed gameId);

    error GameNotFound();
    error GameAlreadyJoined();
    error GameNotJoined();
    error GameAlreadySettled();
    error CannotPlaySelf();

    function createGame(externalEuint8 inputRank, bytes calldata inputProof) external returns (uint256 gameId) {
        gameId = nextGameId++;
        Game storage game = games[gameId];
        game.playerA = msg.sender;
        game.rankA = _sanitizeRank(FHE.fromExternal(inputRank, inputProof));
        FHE.allowThis(game.rankA);
        emit GameCreated(gameId, msg.sender);
    }

    function joinGame(uint256 gameId, externalEuint8 inputRank, bytes calldata inputProof) external {
        Game storage game = games[gameId];
        if (game.playerA == address(0)) revert GameNotFound();
        if (game.joined) revert GameAlreadyJoined();
        if (msg.sender == game.playerA) revert CannotPlaySelf();

        game.playerB = msg.sender;
        game.rankB = _sanitizeRank(FHE.fromExternal(inputRank, inputProof));
        game.joined = true;
        FHE.allowThis(game.rankB);
        emit GameJoined(gameId, msg.sender);
    }

    function settle(uint256 gameId) external {
        Game storage game = games[gameId];
        if (game.playerA == address(0)) revert GameNotFound();
        if (!game.joined) revert GameNotJoined();
        if (game.settled) revert GameAlreadySettled();

        ebool aWins = FHE.gt(game.rankA, game.rankB);
        ebool bWins = FHE.gt(game.rankB, game.rankA);
        euint8 code = FHE.select(aWins, FHE.asEuint8(1), FHE.select(bWins, FHE.asEuint8(2), FHE.asEuint8(0)));

        game.winnerCode = code;
        game.settled = true;
        FHE.allowThis(game.winnerCode);
        FHE.allow(game.winnerCode, game.playerA);
        FHE.allow(game.winnerCode, game.playerB);
        emit GameSettled(gameId);
    }

    function getGameMeta(uint256 gameId)
        external
        view
        returns (address playerA, address playerB, bool joined, bool settled)
    {
        Game storage game = games[gameId];
        if (game.playerA == address(0)) revert GameNotFound();
        return (game.playerA, game.playerB, game.joined, game.settled);
    }

    function winnerHandle(uint256 gameId) external view returns (euint8) {
        Game storage game = games[gameId];
        if (game.playerA == address(0)) revert GameNotFound();
        return game.winnerCode;
    }

    function _sanitizeRank(euint8 rank) internal returns (euint8) {
        ebool valid = FHE.and(FHE.ge(rank, FHE.asEuint8(1)), FHE.le(rank, FHE.asEuint8(13)));
        return FHE.select(valid, rank, FHE.asEuint8(0));
    }
}
