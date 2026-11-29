import { initSDK, createInstance, SepoliaConfig } from 'https://cdn.jsdelivr.net/npm/@zama-fhe/relayer-sdk@0.4.5/+esm';

const ABI = [
  'function createGame(bytes32 inputRank, bytes inputProof) returns (uint256)',
  'function joinGame(uint256 gameId, bytes32 inputRank, bytes inputProof)',
  'function settle(uint256 gameId)',
  'function getGameMeta(uint256 gameId) view returns (address,address,bool,bool)',
  'function winnerHandle(uint256 gameId) view returns (bytes32)',
  'event GameCreated(uint256 indexed gameId, address indexed playerA)',
  'event GameJoined(uint256 indexed gameId, address indexed playerB)',
  'event GameSettled(uint256 indexed gameId)',
];

let signer;
let contract;
let fhevmInstance;

const $ = (id) => document.getElementById(id);
const log = (msg) => { $('log').textContent += `${new Date().toISOString()} ${msg}\n`; };

for (const selectId of ['createRank', 'joinRank']) {
  const select = $(selectId);
  for (let rank = 1; rank <= 13; rank += 1) {
    const option = document.createElement('option');
    option.value = String(rank);
    option.textContent = rank === 1 ? 'A' : rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : String(rank);
    select.appendChild(option);
  }
  select.value = '12';
}

async function getFhevm() {
  if (!fhevmInstance) {
    await initSDK();
    fhevmInstance = await createInstance({ ...SepoliaConfig, network: window.ethereum });
    log('Zama relayer SDK initialized for Sepolia.');
  }
  return fhevmInstance;
}

async function getContract() {
  if (!signer) throw new Error('Connect wallet first.');
  const address = $('contractAddress').value.trim();
  if (!ethers.isAddress(address)) throw new Error('Enter the deployed Sepolia contract address.');
  contract = new ethers.Contract(address, ABI, signer);
  return contract;
}

async function encryptRank(rank) {
  const fhevm = await getFhevm();
  const contractAddress = $('contractAddress').value.trim();
  const userAddress = await signer.getAddress();
  const encrypted = await fhevm
    .createEncryptedInput(contractAddress, userAddress)
    .add8(BigInt(rank))
    .encrypt();
  return { handle: encrypted.handles[0], inputProof: encrypted.inputProof };
}

$('connectBtn').addEventListener('click', async () => {
  try {
    if (!window.ethereum) throw new Error('No injected wallet found.');
    const provider = new ethers.BrowserProvider(window.ethereum);
    signer = await provider.getSigner();
    const network = await provider.getNetwork();
    $('walletStatus').textContent = `Connected ${await signer.getAddress()} on chain ${network.chainId}`;
    if (network.chainId !== 11155111n) log('Warning: switch wallet to Sepolia before sending transactions.');
    await getFhevm();
  } catch (err) {
    log(`Error: ${err.message}`);
  }
});

$('createBtn').addEventListener('click', async () => {
  try {
    const c = await getContract();
    const encrypted = await encryptRank($('createRank').value);
    const tx = await c.createGame(encrypted.handle, encrypted.inputProof);
    log(`Create tx: ${tx.hash}`);
    const receipt = await tx.wait();
    const created = receipt.logs
      .map((entry) => { try { return c.interface.parseLog(entry); } catch { return null; } })
      .find((entry) => entry?.name === 'GameCreated');
    log(created ? `Game created. Game ID: ${created.args.gameId}` : 'Game created. Read the GameCreated event for the game ID.');
  } catch (err) {
    log(`Error: ${err.message}`);
  }
});

$('joinBtn').addEventListener('click', async () => {
  try {
    const c = await getContract();
    const encrypted = await encryptRank($('joinRank').value);
    const tx = await c.joinGame(BigInt($('joinGameId').value), encrypted.handle, encrypted.inputProof);
    log(`Join tx: ${tx.hash}`);
    await tx.wait();
    log('Joined. Either player can settle.');
  } catch (err) {
    log(`Error: ${err.message}`);
  }
});

$('settleBtn').addEventListener('click', async () => {
  try {
    const c = await getContract();
    const tx = await c.settle(BigInt($('settleGameId').value));
    log(`Settle tx: ${tx.hash}`);
    await tx.wait();
    log('Settled. Decrypt the winner code below: 0 tie, 1 player A, 2 player B.');
  } catch (err) {
    log(`Error: ${err.message}`);
  }
});

$('metaBtn').addEventListener('click', async () => {
  try {
    const c = await getContract();
    const [playerA, playerB, joined, settled] = await c.getGameMeta(BigInt($('settleGameId').value));
    log(`Meta: A=${playerA} B=${playerB} joined=${joined} settled=${settled}`);
  } catch (err) {
    log(`Error: ${err.message}`);
  }
});

$('decryptBtn').addEventListener('click', async () => {
  try {
    const c = await getContract();
    const fhevm = await getFhevm();
    const gameId = BigInt($('settleGameId').value);
    const handle = await c.winnerHandle(gameId);
    const contractAddress = $('contractAddress').value.trim();
    const userAddress = await signer.getAddress();
    const { publicKey, privateKey } = fhevm.generateKeypair();
    const startTimestamp = Math.floor(Date.now() / 1000);
    const durationDays = 1;
    const eip712 = fhevm.createEIP712(publicKey, [contractAddress], startTimestamp, durationDays);
    const signature = await signer.signTypedData(eip712.domain, { UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification }, eip712.message);
    const results = await fhevm.userDecrypt(
      [{ handle, contractAddress }],
      privateKey,
      publicKey,
      signature.replace('0x', ''),
      [contractAddress],
      userAddress,
      startTimestamp,
      durationDays,
    );
    const code = results[handle];
    const label = code === 0n || code === 0 ? 'Tie' : code === 1n || code === 1 ? 'Player A wins' : 'Player B wins';
    log(`Winner code: ${code} (${label}). Ranks stay encrypted.`);
  } catch (err) {
    log(`Error: ${err.message}`);
  }
});
