# Confidential High-Low Duel

Zama Confidential Gaming Season 5 prototype for Sepolia.

Two players submit encrypted card ranks from 1 to 13. The FHEVM contract compares the encrypted ranks and stores an encrypted winner code. The ranks stay hidden; the players decrypt only the result code: `0` tie, `1` player A, `2` player B.

## What is included

- `contracts/ConfidentialHighLowFHEVM.sol` — Sepolia FHEVM contract using `@fhevm/solidity`.
- `contracts/ConfidentialHighLowLocal.sol` — local commit-reveal mirror used for deterministic EVM tests.
- `frontend/` — static wallet UI for create, join, settle, and metadata reads.
- `scripts/compile.js` — compiles both contracts and writes artifacts.
- `scripts/deploy-sepolia.js` — deployment script for Sepolia. It reads `SEPOLIA_RPC_URL` and `PRIVATE_KEY` from the shell.
- `test/local-game.test.js` — local Ganache test for the game flow and FHEVM artifact checks.
- `docs/SUBMISSION.md` — submission copy and demo checklist.
- `docs/X_POST_DRAFT.md` — X post draft. Not posted.

## Local verification

```bash
npm install
npm run compile
npm test
```

The local test deploys the mirror contract to Ganache, checks that a wrong reveal fails, checks that a non-player cannot reveal, then settles a 12 vs 9 game and verifies player A wins. It also checks that the FHEVM artifact exposes `createGame`, `joinGame`, `settle`, `winnerHandle`, and `getGameMeta`.

## Sepolia deployment prep

```bash
npm run compile
SEPOLIA_RPC_URL=<sepolia rpc> PRIVATE_KEY=<deployer key> npm run deploy:sepolia
```

After deployment, paste the contract address into the frontend. The frontend loads `@zama-fhe/relayer-sdk@0.4.5` (web build), encrypts ranks with `createEncryptedInput(...).add8(rank).encrypt()`, and decrypts only the winner code through the EIP-712 `userDecrypt` flow.

## Fairness model

- Hands are encrypted before submission.
- The contract sanitizes encrypted ranks to the 1-13 range by mapping invalid encrypted values to 0.
- Settlement compares ciphertexts with `FHE.gt` and `FHE.select`.
- The contract grants decryption access only to the encrypted winner code for the two players.
- No card rank is revealed by the FHEVM contract.
