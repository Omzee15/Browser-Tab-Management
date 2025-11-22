document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('save-btn').addEventListener('click', save);
    document.getElementById('cancel-btn').addEventListener('click', () => window.close());

    // Allow Enter key to save
    document.getElementById('group-name').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') save();
    });
});

function save() {
    const name = document.getElementById('group-name').value.trim() || "Untitled Group";

    chrome.storage.local.get(['pendingGroup', 'tabGroups'], (result) => {
        if (result.pendingGroup) {
            const groups = result.tabGroups || [];
            groups.push({
                name: name,
                timestamp: result.pendingGroup.timestamp,
                tabs: result.pendingGroup.tabs
            });

            chrome.storage.local.set({ tabGroups: groups, pendingGroup: null }, () => {
                window.close();
            });
        } else {
            alert("No pending group found to save.");
            window.close();
        }
    });
}
