const { ethers } = require('ethers');
require('dotenv').config();

async function check() {
    const provider = new ethers.providers.JsonRpcProvider(process.env.RPC_URL);
    const contract = new ethers.Contract(
        "0xAe1E00e28f3ED78f9E2B2f2b12a3722C6B5587",
        ["function owner() view returns (address)"],
        provider
    );
    try {
        const owner = await contract.owner();
        console.log("Contract Owner is:", owner);
    } catch (e) {
        console.error("Error calling owner():", e.message);
    }
}
check();
