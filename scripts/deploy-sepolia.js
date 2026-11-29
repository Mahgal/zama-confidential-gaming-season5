const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');

async function main() {
  const rpcUrl = process.env.SEPOLIA_RPC_URL;
  const privateKey = process.env.PRIVATE_KEY;
  if (!rpcUrl || !privateKey) {
    throw new Error('Set SEPOLIA_RPC_URL and PRIVATE_KEY in the shell before deploying. Do not commit them.');
  }

  const artifactPath = path.join(__dirname, '..', 'artifacts', 'ConfidentialHighLowFHEVM.json');
  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);
  const network = await provider.getNetwork();
  if (network.chainId !== 11155111n) {
    throw new Error(`Expected Sepolia chainId 11155111, got ${network.chainId}`);
  }

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(`ConfidentialHighLowFHEVM deployed: ${address}`);
  console.log(`Explorer: https://sepolia.etherscan.io/address/${address}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
