require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { ethers } = require('ethers');

const app = express();
// --- Middleware ---
app.use(cors());
app.use(express.json());

// Request Logger
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// --- Routes ---
// Moved BEFORE static files to ensure API routes take precedence

// --- Configuration ---
const PORT = 3000;
const CONTRACT_ADDRESS = "0xBFdD918E3A2dc6e493c22B2f2b12a3722C6B5587";
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const RPC_URL = process.env.RPC_URL || "https://rpc.sepolia.org"; // Default public RPC

if (!PRIVATE_KEY) {
    console.error("FATAL: PRIVATE_KEY is missing in .env file.");
    process.exit(1);
}

// --- Blockchain Setup ---
const provider = new ethers.providers.JsonRpcProvider(RPC_URL);
const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

const CONTRACT_ABI = [
    "function submitComplaint(string memory _complaintText) public",
    "function nextId() public view returns (uint256)",
    "function complaints(uint256) public view returns (uint256 complaintId, string memory complaintText, uint8 status, address student)",
    "function updateComplaintStatus(uint256 _complaintId, uint8 _status) public",
    "function owner() public view returns (address)"
];

const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, wallet);

console.log(`Connected to blockchain with wallet: ${wallet.address}`);

// --- Diagnostics ---
async function runDiagnostics() {
    try {
        const balance = await wallet.getBalance();
        console.log(`Wallet Balance: ${ethers.utils.formatEther(balance)} ETH`);

        const contractOwner = await contract.owner();
        console.log(`Contract Owner: ${contractOwner}`);

        if (contractOwner.toLowerCase() !== wallet.address.toLowerCase()) {
            console.warn(`[WARNING] Relayer wallet DOES NOT match contract owner.`);
            console.warn(`If updateComplaintStatus is restricted to 'onlyOwner', it will fail.`);
        } else {
            console.log(`[SUCCESS] Relayer wallet matches contract owner.`);
        }
    } catch (e) {
        console.warn(`[DIAGNOSTIC NOTICE] Could not fetch contract owner. Contract might not have an 'owner()' function or uses a different authority pattern.`);
    }
}
runDiagnostics();


// --- Routes (API) ---
// Moved BEFORE static files to ensure API routes take precedence
const instanceId = Math.random().toString(36).substring(7);

// 1. Submit Complaint (Relayer logic)
app.post('/api/complaint', async (req, res) => {
    try {
        const { department, category, description } = req.body;

        if (!department || !category || !description) {
            return res.status(400).json({ error: "Missing fields" });
        }

        const formattedText = `[${department}] [${category}] ${description}`;
        console.log(`Relaying complaint: ${formattedText}`);

        // Send Transaction
        const tx = await contract.submitComplaint(formattedText);
        console.log(`Transaction sent: ${tx.hash}`);

        // Wait for it to be mined (optional, but good for feedback)
        await tx.wait();
        console.log(`Transaction mined: ${tx.hash}`);

        res.json({ success: true, txHash: tx.hash });

    } catch (error) {
        console.error("Relayer Error:", error);

        let msg = "Failed to submit to blockchain";
        if (error.code === 'INSUFFICIENT_FUNDS') {
            msg = "College Wallet has 0 ETH (Insufficient Funds). Please fund the wallet.";
        } else if (error.code === 'NETWORK_ERROR') {
            msg = "Network Error: Could not connect to Sepolia.";
        }

        res.status(500).json({ error: msg, details: error.message });
    }
});

// 2. Update Status (Harden logic with Deep Diagnostics)
app.post('/api/update-status', async (req, res) => {
    console.log(`[Relayer-${instanceId}] Incoming Update Request`);
    try {
        const { complaintId, status } = req.body;

        // --- Validation ---
        if (complaintId === undefined || status === undefined) {
            return res.status(400).json({ error: "Missing required fields (complaintId, status)" });
        }

        const idNum = parseInt(complaintId);
        const statusNum = parseInt(status);

        if (isNaN(idNum) || isNaN(statusNum)) {
            return res.status(400).json({ error: "Invalid input types. ID and Status must be numbers." });
        }

        if (statusNum < 0 || statusNum > 2) {
            return res.status(400).json({ error: "Invalid status value (0-2 allowed)." });
        }

        console.log(`[Relayer-${instanceId}] Signer: ${wallet.address}`);
        console.log(`[Relayer-${instanceId}] Updating ID: ${idNum} to Status: ${statusNum}`);

        // --- Pre-flight Simulation ---
        try {
            await contract.callStatic.updateComplaintStatus(idNum, statusNum);
            console.log(`[Relayer-${instanceId}] Simulation: SUCCESS ✅`);
        } catch (simError) {
            console.error(`[Relayer-${instanceId}] Simulation: FAILED ❌`);
            const reason = simError.reason || "Reverted (Only Owner or Invalid ID)";
            return res.status(400).json({ error: "Blockchain Revert", details: reason });
        }

        // --- Execution ---
        const tx = await contract.updateComplaintStatus(idNum, statusNum, {
            gasLimit: 300000
        });
        console.log(`[Relayer-${instanceId}] Tx SENT: ${tx.hash}`);

        const receipt = await tx.wait();

        if (receipt.status === 0) {
            throw new Error("Transaction mined but REVERTED on-chain.");
        }

        console.log(`[Relayer-${instanceId}] SUCCESS! Confirmed in block ${receipt.blockNumber}`);

        res.json({
            success: true,
            txHash: tx.hash,
            message: "Status successfully updated on-chain!"
        });

    } catch (error) {
        console.error("Critical Update Error:", error);
        res.status(500).json({
            error: "Transaction Failed",
            details: error.reason || error.message
        });
    }
});

// 3. Get Contract Owner (for frontend authorization)
app.get('/api/owner', async (req, res) => {
    console.log(`[Relayer-${instanceId}] GET /api/owner requested`);
    try {
        const owner = await contract.owner();
        console.log(`[Relayer-${instanceId}] Returning owner: ${owner}`);
        res.json({ owner });
    } catch (error) {
        console.error("Error fetching owner:", error);
        res.status(500).json({ error: "Failed to fetch contract owner" });
    }
});

// 4. data Proxy (Optimized & Resilient)
app.get('/api/complaints', async (req, res) => {
    console.log(`[Relayer-${instanceId}] GET /api/complaints requested`);
    try {
        const nextId = await contract.nextId();
        const total = nextId.toNumber();

        const fetchCount = Math.min(total, 30);
        const promises = [];
        const indices = [];

        // Fetch loop
        for (let i = total - 1; i >= Math.max(0, total - fetchCount); i--) {
            promises.push(contract.complaints(i));
            indices.push(i);
        }

        const results = await Promise.allSettled(promises);

        const complaints = results
            .map((r, idx) => {
                if (r.status === 'fulfilled') {
                    return {
                        id: indices[idx], // ARRAY INDEX used for contract updates
                        onChainStructId: r.value.complaintId.toString(),
                        text: r.value.complaintText,
                        status: r.value.status
                    };
                }
                return null;
            })
            .filter(c => c !== null);

        if (complaints.length > 0) {
            console.log(`[Relayer-${instanceId}] Serving ${complaints.length} complaints. Top index: ${indices[0]}`);
            console.log(`[Relayer-${instanceId}] First complaint: ID=${complaints[0].id}, OnChainID=${complaints[0].onChainStructId}, Status=${complaints[0].status}`);
        } else {
            console.log(`[Relayer-${instanceId}] No complaints found.`);
        }
        res.json(complaints);
    } catch (error) {
        console.error("Read Error:", error);
        res.status(500).json({ error: "Failed to fetch", details: error.message });
    }
});

// --- 4. Catch-all Static Files ---
app.use(express.static(__dirname));

// --- 5. Global Error Handler (Ensures JSON response) ---
app.use((err, req, res, next) => {
    console.error("Global Server Error:", err);
    res.status(500).json({
        error: "Internal Server Error",
        details: err.message
    });
});

// --- 6. 404 Handler (Ensures JSON response) ---
app.use((req, res) => {
    console.warn(`404 Not Found: ${req.method} ${req.url}`);
    res.status(404).json({ error: "Route not found" });
});

app.listen(PORT, () => {
    console.log(`Relayer Server [${instanceId}] running at http://localhost:${PORT}`);
    console.log(`College Wallet Address: ${wallet.address}`);
});
