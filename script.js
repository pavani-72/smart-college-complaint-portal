// Main JS - restored logic for Student/Admin separation

let currentView = 'student';
let authorityWalletAddress = ""; // Fetched from backend

// Strict Authorization Check
async function verifyAuthorization() {
    console.log("Verifying authorization...");
    if (typeof window.ethereum === 'undefined') {
        alert("MetaMask is required to access the Authority Portal. Please install it to continue.");
        return false;
    }

    try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        if (!accounts || accounts.length === 0) {
            alert("No accounts found. Please unlock MetaMask.");
            return false;
        }
        const wallet = accounts[0].toLowerCase();
        console.log("Connected wallet:", wallet);

        // Fetch official owner from backend if not already fetched
        if (!authorityWalletAddress) {
            console.log("Fetching owner address from backend...");
            const res = await fetch('/api/owner');

            if (!res.ok) {
                const errText = await res.text();
                console.error("Backend /api/owner fetch failed!", { status: res.status, statusText: res.statusText, body: errText });
                throw new Error(`Server returned error ${res.status}: ${res.statusText}`);
            }

            const data = await res.json();
            console.log("Fetched auth data:", data);

            if (!data || !data.owner) {
                console.error("Malformed owner data response:", data);
                throw new Error("Backend response missing 'owner' field.");
            }
            authorityWalletAddress = data.owner.toLowerCase();
        }
        console.log("Authorized address:", authorityWalletAddress);

        if (wallet !== authorityWalletAddress) {
            alert("Unauthorized Access: This panel is restricted to the College Authority (" + authorityWalletAddress.substring(0, 10) + "...).");
            return false;
        }

        return true; // Successfully verified
    } catch (err) {
        console.error("Auth Error:", err);
        alert("Authorization Failed: " + err.message);
        return false;
    }
}

function init() {
    // Check if wallet is connected previously
    if (window.ethereum && window.ethereum.selectedAddress) {
        // Optional: auto-connect logic
    }
}

// --- Navigation ---
function enterStudentMode() {
    switchView('student');
}

function enterAuthorityMode() {
    switchView('authority');
}

async function switchView(view) {
    console.log("Switching view to:", view);
    // If trying to access Authority, verify FIRST
    if (view === 'authority') {
        const isAuthorized = await verifyAuthorization();
        if (!isAuthorized) {
            // verifyAuthorization already alerts
            return;
        }
    }

    currentView = view;
    const studentContainer = document.getElementById('studentView');
    const authContainer = document.getElementById('authorityView');
    const landingSection = document.getElementById('landing-section');
    const appContainer = document.getElementById('app-container');
    const btnStudent = document.getElementById('btnStudentView');
    const btnAuth = document.getElementById('btnAuthorityView');

    // Handle visibility
    if (view === 'landing') {
        landingSection.classList.remove('hidden');
        appContainer.classList.add('hidden');
        return;
    }

    landingSection.classList.add('hidden');
    appContainer.classList.remove('hidden');

    if (view === 'student') {
        studentContainer.classList.remove('hidden');
        authContainer.classList.add('hidden');
        btnStudent.classList.add('btn-active');
        btnAuth.classList.remove('btn-active');
    } else {
        studentContainer.classList.add('hidden');
        authContainer.classList.remove('hidden');
        btnStudent.classList.remove('btn-active');
        btnAuth.classList.add('btn-active');
    }

    loadComplaints();
}

// Make globally available
window.enterStudentMode = enterStudentMode;
window.enterAuthorityMode = enterAuthorityMode;

document.addEventListener('DOMContentLoaded', async () => {
    // Initial fetch of authority address
    try {
        const res = await fetch('/api/owner');
        const data = await res.json();
        authorityWalletAddress = data.owner.toLowerCase();
    } catch (e) {
        console.error("Failed to fetch owner info:", e);
    }

    document.getElementById('btnStudentView').onclick = () => switchView('student');
    document.getElementById('btnAuthorityView').onclick = () => switchView('authority');

    // Filter checkbox
    const hideCheck = document.getElementById('hideResolvedCheck');
    if (hideCheck) {
        hideCheck.onchange = () => loadComplaints();
    }

    document.getElementById('complaintForm').onsubmit = submitComplaint;
});

// --- API Calls ---

async function submitComplaint(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.innerText = "Submitting...";
    btn.disabled = true;

    const department = document.getElementById('department').value;
    const category = document.getElementById('category').value;
    const description = document.getElementById('description').value;

    try {
        const response = await fetch('/api/complaint', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                department,
                category,
                description: `[${category}] ${description}`
            })
        });

        const data = await response.json();

        if (data.success) {
            document.getElementById('successMessage').classList.remove('hidden');
            document.getElementById('complaintForm').reset();
            loadComplaints(); // Refresh list
        } else {
            alert('Error: ' + JSON.stringify(data.error));
        }

    } catch (err) {
        console.error(err);
        alert('Network Request Failed');
    } finally {
        btn.innerText = "Submit Complaint";
        btn.disabled = false;
    }
}

async function loadComplaints() {
    const list = document.getElementById('complaintList');
    // Using simple text loading indicator

    try {
        const response = await fetch('/api/complaints');
        const complaints = await response.json();

        list.innerHTML = ''; // Clear loading
        const adminList = document.getElementById('adminComplaintList');
        if (adminList) adminList.innerHTML = '';

        if (complaints.length === 0) {
            list.innerHTML = '<div style="color:#aaa">No complaints found.</div>';
            return;
        }

        // Display complaints as-is (backend already sends newest first)
        complaints.forEach(c => {
            const card = document.createElement('div');
            card.className = 'complaint-card';

            // Status mapping logic
            const statusNames = ['Submitted', 'Under Review', 'Resolved'];
            const statusClass = ['status-submitted', 'status-reviewed', 'status-resolved'];

            const isAdminView = currentView === 'authority';

            // Verified check
            const userWallet = (window.ethereum && window.ethereum.selectedAddress) ? window.ethereum.selectedAddress.toLowerCase() : "";
            const isAuthorized = isAdminView && (userWallet === authorityWalletAddress);

            // Blockchain Transparency: Check for recent updates
            const storedUpdates = JSON.parse(localStorage.getItem('blockchainUpdates') || '{}');
            const txHash = storedUpdates[c.id];
            let verificationSection = '';

            if (txHash) {
                verificationSection = `
                    <div class="verification-box">
                        <span class="verification-label">Last Proven Update:</span>
                        <a href="https://sepolia.etherscan.io/tx/${txHash}" target="_blank" class="tx-link">
                            ${txHash.substring(0, 20)}...
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>
                        </a>
                    </div>
                `;
            }

            // NEW: Filter logic for resolved complaints in Admin View
            const hideResolved = document.getElementById('hideResolvedCheck')?.checked;
            if (isAdminView && hideResolved && c.status === 2) {
                return; // Skip resolved complaints in admin view if filtered
            }

            let adminControls = '';
            if (isAuthorized) {
                adminControls = `
                    <div class="admin-actions">
                        <select class="status-select" id="status-select-${c.id}">
                            <option value="0" ${c.status === 0 ? 'selected' : ''}>SUBMITTED</option>
                            <option value="1" ${c.status === 1 ? 'selected' : ''}>UNDER REVIEW</option>
                            <option value="2" ${c.status === 2 ? 'selected' : ''}>RESOLVED</option>
                        </select>
                        <button class="update-btn" onclick="updateStatus(${c.id}, this)">Update</button>
                    </div>
                `;
            }

            card.innerHTML = `
                <div class="card-header">
                    <span class="badge badge-dept">ID: ${c.id}</span>
                    <span class="badge ${statusClass[c.status] || 'status-submitted'}">${statusNames[c.status] || 'Submitted'}</span>
                </div>
                <p class="description">${c.text}</p>
                ${adminControls}
                ${verificationSection}
                <div class="card-footer">
                    <span>Verified on Chain</span>
                </div>
            `;

            if (isAdminView) {
                const adminList = document.getElementById('adminComplaintList');
                if (adminList) adminList.appendChild(card);
            } else {
                list.appendChild(card);
            }
        });

    } catch (err) {
        console.error(err);
        const errorMsg = err.message || "Failed to connect to server";
        const errorHtml = `
            <div style="color:#fca5a5; padding: 1.5rem; background: rgba(220, 38, 38, 0.1); border: 1px solid rgba(220, 38, 38, 0.2); border-radius: 8px; text-align: center;">
                <div style="font-size: 1.5rem; margin-bottom: 0.5rem;">⚠️</div>
                <strong>Dashboard Loading Error</strong><br>
                <p style="font-size: 0.85rem; margin: 0.5rem 0;">${errorMsg}</p>
                <button onclick="loadComplaints()" class="btn btn-sm btn-outline" style="margin-top: 0.5rem;">Try Again</button>
            </div>
        `;
        list.innerHTML = errorHtml;
        if (adminList) adminList.innerHTML = errorHtml;
    }
}

// --- Wallet ---
async function connectWallet() {
    if (window.ethereum) {
        try {
            const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
            const btn = document.getElementById('connectWalletBtn');
            btn.innerText = accounts[0].substring(0, 6) + "...";
            loadComplaints(); // Reload to ensure admin sees fresh data
        } catch (e) {
            alert("Connection Rejected");
        }
    } else {
        alert("Install MetaMask");
    }
}
window.connectWallet = connectWallet;

async function updateStatus(complaintId, btn) {
    // 1. Double check authorization
    if (!await verifyAuthorization()) return;

    // Target the select element specifically by ID for reliability
    const select = document.getElementById(`status-select-${complaintId}`);
    if (!select) {
        console.error("Select element not found for ID:", complaintId);
        return;
    }
    const newStatus = parseInt(select.value);

    if (isNaN(newStatus)) {
        alert("Invalid status selected.");
        return;
    }

    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = "Mining..."; // Feedback while we wait for tx.wait()
    select.disabled = true;

    try {
        console.log(`[StatusUpdate] Requesting ID ${complaintId} -> Status ${newStatus}`);

        const response = await fetch('/api/update-status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                complaintId: parseInt(complaintId),
                status: newStatus
            })
        });

        const data = await response.json();

        if (data.success) {
            // Save to localStorage for visibility
            const storedUpdates = JSON.parse(localStorage.getItem('blockchainUpdates') || '{}');
            storedUpdates[complaintId] = data.txHash;
            localStorage.setItem('blockchainUpdates', JSON.stringify(storedUpdates));

            alert(`Confirmed! ✅\nStatus updated on-chain.\n\nTx Hash: ${data.txHash}\n(Clicking 'OK' will refresh the card with an explorer link)`);
            // 2. REFRESH the UI immediately
            loadComplaints();
        } else {
            console.error("Update failed:", data);
            const detailMsg = data.details ? `\n\nReason: ${data.details}` : "";
            alert(`Update Failed: ${data.error}${detailMsg}`);
        }
    } catch (err) {
        console.error("Network/API Error:", err);
        alert("Connection Error: Could not reach the relayer server.");
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
        select.disabled = false;
    }
}

window.updateStatus = updateStatus;

// Init load
loadComplaints();
