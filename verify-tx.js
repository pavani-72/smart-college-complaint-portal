const { ethers } = require('ethers');
require('dotenv').config();

/**
 * DIRECT BLOCKCHAIN VERIFICATION SCRIPT
 * This script proves a transaction exists by querying the blockchain RPC directly.
 */

async function verifyTransaction(txHash) {
    // 1. Connect to Sepolia Network
    const rpcUrl = process.env.RPC_URL || "https://rpc.sepolia.org";
    const provider = new ethers.providers.JsonRpcProvider(rpcUrl);

    console.log(`\n--- Verification Start: ${txHash} ---\n`);

    try {
        // 2. Fetch Transaction Receipt
        // The receipt is only generated once a transaction is included in a block.
        const receipt = await provider.getTransactionReceipt(txHash);

        if (!receipt) {
            console.log("❌ RECEIPT IS NULL");
            console.log("Meaning: The transaction is either still pending in the mempool or does not exist.");
            console.log("Wait a few seconds or check if the hash is correct.");
            return;
        }

        // 3. Print On-Chain Evidence
        console.log("✅ TRANSACTION FOUND ON-CHAIN\n");
        console.log(`Block Number:  ${receipt.blockNumber}`);
        console.log(`Block Hash:    ${receipt.blockHash}`);
        console.log(`From Address:  ${receipt.from}`);
        console.log(`To Address:    ${receipt.to}`);
        console.log(`Status:        ${receipt.status === 1 ? "SUCCESS (1)" : "REVERTED (0)"}`);
        console.log(`Gas Used:      ${receipt.gasUsed.toString()}`);
        console.log(`Confirmations: ${await receipt.confirmations()}`);

        console.log("\n--- Technical Proof Analysis ---");
        console.log("1. Block Hash: The unique cryptographic fingerprint of the container (block) holding this transaction.");
        console.log("2. Status: '1' confirms the contract logic executed without hitting a 'revert' or 'require' error.");
        console.log("3. Permanent Record: Because this receipt has a block number, it is now part of the immutable ledger history.");

    } catch (error) {
        console.error("Connection Error:", error.message);
    }
}

// Replace with a hash you want to see, or pass via command line
const inputHash = process.argv[2] || "0xBFdD918E3A2dc6e493c22B2f2b12a3722C6B5587"; // placeholder or sample
if (inputHash.startsWith("0x")) {
    verifyTransaction(inputHash);
} else {
    console.log("Usage: node verify-tx.js <TRANSACTION_HASH>");
}
