# Submission pack

## Project name

Confidential High-Low Duel

## One-line pitch

A two-player card duel on Zama FHEVM where both hands stay encrypted and only the winner code becomes decryptable.

## Problem

Card games need hidden information, but public blockchains expose state. A normal on-chain high-low game would leak each player's rank or force a reveal that changes the game. This prototype keeps ranks encrypted through settlement.

## How it works

1. Player A encrypts a rank from 1 to 13 and creates a game.
2. Player B encrypts a rank and joins.
3. Anyone can call `settle`.
4. The contract compares encrypted ranks with FHE operations.
5. The contract stores an encrypted winner code and grants access to the two players.
6. The frontend decrypts only the winner code: 0 tie, 1 player A, 2 player B.

## Technical notes

- Network: Ethereum Sepolia.
- Contract: `ConfidentialHighLowFHEVM.sol`.
- Encrypted type: `euint8`.
- Invalid encrypted ranks are mapped to 0 inside the encrypted domain.
- Local tests use a commit-reveal mirror because Ganache does not provide the FHEVM coprocessor.

## Demo checklist for the human video

- Show the contract address on Sepolia after deployment.
- Create a game with one wallet.
- Join with a second wallet.
- Settle the game.
- Decrypt the winner code and show that the ranks were not exposed in contract state.
- Mention the local test command and result.

## Links to fill before submission

- Repository: TODO (push this folder to a public repo)
- Live frontend: TODO (host `frontend/` over HTTPS)
- Sepolia contract: TODO (deploy, then paste the address into the frontend and here)
- Demo video: TODO, recorded by the user (3 minutes, real person on camera; AI video/voiceover is not accepted)
- X post: draft ready in `docs/X_POST_DRAFT.md`, publish after deployment
