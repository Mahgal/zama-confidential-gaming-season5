// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Local commit-reveal mirror for deterministic tests
/// @notice This contract mirrors the game flow for local EVM tests. The Sepolia
/// submission contract is ConfidentialHighLowFHEVM, where ranks stay encrypted
/// and only the winner code is made decryptable to the two players.
contract ConfidentialHighLowLocal {
    enum Phase {
        Open,
        Locked,
        Settled,
        Cancelled
    }

    struct Game {
        address playerA;
        address playerB;
        bytes32 commitmentA;
        bytes32 commitmentB;
        uint8 rankA;
        uint8 rankB;
        bool revealedA;
        bool revealedB;
        uint256 revealDeadline;
        address winner;
        Phase phase;
    }

    uint256 public nextGameId = 1;
    uint256 public constant REVEAL_WINDOW = 1 hours;
    mapping(uint256 => Game) public games;

    event GameCreated(uint256 indexed gameId, address indexed playerA, bytes32 commitmentA);
    event GameJoined(uint256 indexed gameId, address indexed playerB, bytes32 commitmentB, uint256 revealDeadline);
    event Revealed(uint256 indexed gameId, address indexed player, uint8 rank);
    event Settled(uint256 indexed gameId, address winner, uint8 rankA, uint8 rankB);
    event Cancelled(uint256 indexed gameId);

    error BadCommitment();
    error BadPhase();
    error BadRank();
    error CannotPlaySelf();
    error GameNotFound();
    error NotPlayer();
    error RevealClosed();

    function commitmentFor(address player, uint8 rank, bytes32 salt) public pure returns (bytes32) {
        if (rank < 1 || rank > 13) revert BadRank();
        return keccak256(abi.encodePacked(player, rank, salt));
    }

    function createGame(bytes32 commitment) external returns (uint256 gameId) {
        if (commitment == bytes32(0)) revert BadCommitment();
        gameId = nextGameId++;
        games[gameId] = Game({
            playerA: msg.sender,
            playerB: address(0),
            commitmentA: commitment,
            commitmentB: bytes32(0),
            rankA: 0,
            rankB: 0,
            revealedA: false,
            revealedB: false,
            revealDeadline: 0,
            winner: address(0),
            phase: Phase.Open
        });
        emit GameCreated(gameId, msg.sender, commitment);
    }

    function joinGame(uint256 gameId, bytes32 commitment) external {
        Game storage game = _game(gameId);
        if (game.phase != Phase.Open) revert BadPhase();
        if (msg.sender == game.playerA) revert CannotPlaySelf();
        if (commitment == bytes32(0)) revert BadCommitment();

        game.playerB = msg.sender;
        game.commitmentB = commitment;
        game.revealDeadline = block.timestamp + REVEAL_WINDOW;
        game.phase = Phase.Locked;
        emit GameJoined(gameId, msg.sender, commitment, game.revealDeadline);
    }

    function reveal(uint256 gameId, uint8 rank, bytes32 salt) external {
        Game storage game = _game(gameId);
        if (game.phase != Phase.Locked) revert BadPhase();
        if (block.timestamp > game.revealDeadline) revert RevealClosed();
        if (rank < 1 || rank > 13) revert BadRank();

        if (msg.sender == game.playerA) {
            if (commitmentFor(msg.sender, rank, salt) != game.commitmentA) revert BadCommitment();
            game.rankA = rank;
            game.revealedA = true;
        } else if (msg.sender == game.playerB) {
            if (commitmentFor(msg.sender, rank, salt) != game.commitmentB) revert BadCommitment();
            game.rankB = rank;
            game.revealedB = true;
        } else {
            revert NotPlayer();
        }

        emit Revealed(gameId, msg.sender, rank);
        if (game.revealedA && game.revealedB) {
            _settle(gameId, game);
        }
    }

    function settleTimeout(uint256 gameId) external {
        Game storage game = _game(gameId);
        if (game.phase != Phase.Locked) revert BadPhase();
        if (block.timestamp <= game.revealDeadline) revert BadPhase();

        if (game.revealedA && !game.revealedB) {
            game.winner = game.playerA;
            game.phase = Phase.Settled;
            emit Settled(gameId, game.winner, game.rankA, game.rankB);
        } else if (game.revealedB && !game.revealedA) {
            game.winner = game.playerB;
            game.phase = Phase.Settled;
            emit Settled(gameId, game.winner, game.rankA, game.rankB);
        } else {
            game.phase = Phase.Cancelled;
            emit Cancelled(gameId);
        }
    }

    function _settle(uint256 gameId, Game storage game) internal {
        if (game.rankA > game.rankB) {
            game.winner = game.playerA;
        } else if (game.rankB > game.rankA) {
            game.winner = game.playerB;
        } else {
            game.winner = address(0);
        }
        game.phase = Phase.Settled;
        emit Settled(gameId, game.winner, game.rankA, game.rankB);
    }

    function _game(uint256 gameId) internal view returns (Game storage game) {
        game = games[gameId];
        if (game.playerA == address(0)) revert GameNotFound();
    }
}
