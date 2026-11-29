# Deployment notes

Target network: Ethereum Sepolia (`chainId` 11155111).

## Preflight

- Compile first: `npm run compile`.
- Confirm the artifact exists at `artifacts/ConfidentialHighLowFHEVM.json`.
- Fund the deployer wallet with Sepolia ETH.
- Keep `PRIVATE_KEY` in the shell only. Do not commit it.

## Deploy

```bash
SEPOLIA_RPC_URL=<sepolia rpc> PRIVATE_KEY=<deployer key> npm run deploy:sepolia
```

The script refuses to deploy if the RPC reports a chain other than Sepolia.

## Frontend wiring

The frontend already integrates `@zama-fhe/relayer-sdk@0.4.5` (web build):

1. Paste the deployed address into the frontend contract field and connect a Sepolia wallet.
2. On connect, the page runs `initSDK()` and `createInstance({ ...SepoliaConfig, network: window.ethereum })`.
3. Create/join encrypt the rank with `createEncryptedInput(contract, user).add8(rank).encrypt()` and send `handles[0]` plus `inputProof` to the contract.
4. After settlement, "Decrypt winner code" reads `winnerHandle(gameId)`, generates a keypair, signs the EIP-712 user-decrypt request, and calls `userDecrypt`. Only the winner code (0/1/2) is revealed; ranks stay encrypted.

Serve the `frontend/` folder over HTTPS (or localhost) so the ES module and wallet injection work.

## Status

Prepared only. No Sepolia deployment was broadcast in this local build.
