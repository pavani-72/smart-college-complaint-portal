# Smart College Complaint Portal
### A Web3-Based Anonymous Grievance Redressal System

The **Smart College Complaint Portal** is a decentralized application (dApp) designed to provide a secure, anonymous, and transparent way for students to voice their concerns. By leveraging the Ethereum **Sepolia Testnet**, the system ensures that every grievance is permanently recorded and every administrative action is publicly verifiable.

---

## 🚀 The Problem
Traditional college complaint systems often suffer from:
- **Fear of Retaliation**: Students hesitate to report issues due to lack of true anonymity.
- **Opacity**: Complaints can be ignored, altered, or deleted without accountability.
- **Lack of Trust**: No verifiable proof that administrators reviewed or resolved issues.

---

## 💡 Why Web3?
In a conventional Web2 system, the institution controls the database and can:
1. Delete complaints.
2. Modify complaint status without trace.
3. Deny the existence of submitted grievances.

**Web3 addresses these issues by enabling:**
- **Immutability**: Complaints written to the blockchain cannot be altered or deleted.
- **Accountability**: Every status update requires an on-chain transaction.
- **Trustless Verification**: Students can independently verify complaint status on a public blockchain.

---

## 🛠 Features
- **Anonymous Student Submission**: Students submit complaints without connecting a wallet.
- **Gasless Transactions**: A backend relayer pays gas fees for student submissions.
- **Role-Based Authority Access**: Only the contract owner (Administrator) can update complaint status.
- **On-Chain Transparency**: Every update provides a transaction hash and Etherscan link.
- **Synchronous Verification**: UI updates only after blockchain confirmation.

---

## 🏗 System Architecture
1. **Frontend**: HTML5, CSS3, Vanilla JavaScript.
2. **Backend (Relayer)**: Node.js + Express server handling gasless transactions.
3. **Smart Contract**: Solidity contract deployed on Sepolia Testnet.
4. **Transparency Layer**: Integration with Etherscan and transaction verification tools.

---

## 💻 Tech Stack
- **Blockchain**: Ethereum (Sepolia Testnet)
- **Languages**: Solidity, JavaScript
- **Libraries**: ethers.js, Express, dotenv
- **Tools**: MetaMask, Etherscan
- **Runtime**: Node.js

---

## 📋 Smart Contract Details
- **Contract Address**: `0xBFdD918E3A2dc6e493c22B2f2b12a3722C6B5587`
- **Network**: Sepolia Testnet
- **Core Functions**:
  - `submitComplaint(string text)`
  - `updateComplaintStatus(uint256 id, uint8 status)`
  - `complaints(uint256 id)` → public view

Status Codes:
- `0` → Submitted  
- `1` → Under Review  
- `2` → Resolved  

---

## 🚀 How to Run Locally

### 1. Prerequisites
- Node.js
- MetaMask (for Authority View)

### 2. Environment Setup
Create a `.env` file based on `.env.example`.

Example `.env`:
```env
PRIVATE_KEY=your_private_key
RPC_URL=your_sepolia_rpc_url
