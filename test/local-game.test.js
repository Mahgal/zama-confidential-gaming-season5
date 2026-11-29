const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ganache = require('ganache');
const { ethers } = require('ethers');

async function main() {
  const artifactPath = path.join(__dirname, '..', 'artifacts', 'ConfidentialHighLowLocal.json');
  if (!fs.existsSync(artifactPath)) {
    throw new Error('Missing artifact. Run npm run compile first.');
  }
  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
  const provider = new ethers.BrowserProvider(ganache.provider({ logging: { quiet: true } }));
  const [alice, bob, mallory] = await Promise.all([provider.getSigner(0), provider.getSigner(1), provider.getSigner(2)]);
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, alice);
  const game = await factory.deploy();
  await game.waitForDeployment();

  const saltA = ethers.keccak256(ethers.toUtf8Bytes('alice-salt'));
  const saltB = ethers.keccak256(ethers.toUtf8Bytes('bob-salt'));
  const commitmentA = await game.commitmentFor(alice.address, 12, saltA);
  const commitmentB = await game.commitmentFor(bob.address, 9, saltB);

  const createTx = await game.createGame(commitmentA);
  await createTx.wait();
  const joinTx = await game.connect(bob).joinGame(1, commitmentB);
  await joinTx.wait();

  await assert.rejects(
    game.connect(mallory).reveal(1, 12, saltA),
    /NotPlayer|revert/i,
    'non-player reveal should fail',
  );
  await assert.rejects(
    game.reveal(1, 11, saltA),
    /BadCommitment|revert/i,
    'wrong rank should fail commitment check',
  );

  await (await game.reveal(1, 12, saltA)).wait();
  await (await game.connect(bob).reveal(1, 9, saltB)).wait();

  const settled = await game.games(1);
  assert.equal(settled.winner, alice.address);
  assert.equal(Number(settled.phase), 2);
  assert.equal(Number(settled.rankA), 12);
  assert.equal(Number(settled.rankB), 9);

  const fheArtifactPath = path.join(__dirname, '..', 'artifacts', 'ConfidentialHighLowFHEVM.json');
  const fheArtifact = JSON.parse(fs.readFileSync(fheArtifactPath, 'utf8'));
  const fnNames = fheArtifact.abi.filter((x) => x.type === 'function').map((x) => x.name);
  for (const required of ['createGame', 'joinGame', 'settle', 'winnerHandle', 'getGameMeta']) {
    assert(fnNames.includes(required), `FHEVM ABI missing ${required}`);
  }
  assert(fheArtifact.bytecode.length > 1000, 'FHEVM bytecode should be non-empty');

  console.log('PASS local game flow: create -> join -> bad reveal rejected -> reveal -> settle');
  console.log(`PASS winner=${settled.winner} phase=${settled.phase} ranks=${settled.rankA}-${settled.rankB}`);
  console.log(`PASS FHEVM artifact ABI functions=${fnNames.join(',')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
