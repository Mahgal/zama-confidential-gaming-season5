# Test evidence

Run from the project root:

```bash
npm install --no-audit --no-fund
npm run compile
npm test
node --check frontend/app.js
node --check scripts/compile.js
node --check scripts/deploy-sepolia.js
node --check test/local-game.test.js
```

Observed output:

```text
compiled ConfidentialHighLowLocal: abi=20 bytecode=6236
compiled ConfidentialHighLowFHEVM: abi=17 bytecode=9286
PASS local game flow: create -> join -> bad reveal rejected -> reveal -> settle
PASS winner=0x4772F26B5DCb5fA305C784B11370B3E534c4105F phase=2 ranks=12-9
PASS FHEVM artifact ABI functions=confidentialProtocolId,createGame,getGameMeta,joinGame,nextGameId,settle,winnerHandle
```

The local test uses Ganache with the commit-reveal mirror contract because Ganache does not provide the FHEVM coprocessor. The FHEVM contract is compile-checked against `@fhevm/solidity` and prepared for Sepolia deployment.

Key SHA-256 checksums at build time:

```text
88f85ee387213953fea75929bf9d17e557a646301ddb77c9293204ec51840f16  contracts/ConfidentialHighLowFHEVM.sol
e3c102b30f21c48934b246ae4008c0ac6d580d6517c27ef572b5c1a3928b836a  contracts/ConfidentialHighLowLocal.sol
887db5819b2c45a7e482acaa9fed35c82fdd2a6aa73dae67b89154cbaedfb078  artifacts/ConfidentialHighLowFHEVM.json
15190790946188972d7d4532c532b9f3ee68bf1ddfbfb58590bca3ea3bd61d32  artifacts/ConfidentialHighLowLocal.json
```

## Relayer SDK integration (2026-11-30)

- Installed `@zama-fhe/relayer-sdk@0.4.5`; frontend imports the web build via CDN ES module.
- Encryption: `createEncryptedInput(contract, user).add8(rank).encrypt()` -> `handles[0]` + `inputProof`.
- Winner decrypt: `generateKeypair` + `createEIP712` + wallet signature + `userDecrypt`.
- Checks: `node --check` on frontend module OK; `npm test` PASS (local flow + FHEVM ABI).
- Deploy script without env vars exits before any network call; no deployment broadcast.
