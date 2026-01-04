const fs = require('fs');
const solc = require('solc');
const { ethers } = require('ethers');
require('dotenv').config();

async function main() {
    // 1. Compile
    console.log("Compiling ComplaintSystem.sol...");
    const source = fs.readFileSync('ComplaintSystem.sol', 'utf8');

    const input = {
        language: 'Solidity',
        sources: {
            'ComplaintSystem.sol': {
                content: source,
            },
        },
        settings: {
            outputSelection: {
                '*': {
                    '*': ['abi', 'evm.bytecode'],
                },
            },
        },
    };

    const output = JSON.parse(solc.compile(JSON.stringify(input)));
    const contractData = output.contracts['ComplaintSystem.sol']['ComplaintSystem'];

    if (!contractData) {
        console.error("Compilation failed:", output.errors);
        return;
    }

    const abi = contractData.abi;
    const bytecode = contractData.evm.bytecode.object;

    // 2. Deploy
    console.log("Deploying to Sepolia...");
    const provider = new ethers.providers.JsonRpcProvider(process.env.RPC_URL);
    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

    const factory = new ethers.ContractFactory(abi, bytecode, wallet);
    const contract = await factory.deploy();

    console.log("Waiting for deployment... Transaction:", contract.deployTransaction.hash);
    await contract.deployed();

    console.log("--- DEPLOYMENT SUCCESS ---");
    console.log("New Contract Address:", contract.address);
    console.log("ABI:", JSON.stringify(abi));
    console.log("--------------------------");

    // Save metadata
    fs.writeFileSync('contract-metadata.json', JSON.stringify({
        address: contract.address,
        abi: abi
    }, null, 2));
}

main().catch(err => {
    console.error("Deployment Error:", err);
});
