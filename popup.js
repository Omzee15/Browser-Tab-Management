document.addEventListener('DOMContentLoaded', () => {
    loadGroups();
    setupEventListeners();
});

function setupEventListeners() {
    const toggleBtn = document.getElementById('toggle-save-btn');
    const saveContainer = document.getElementById('save-input-container');
    const confirmBtn = document.getElementById('confirm-save-btn');
    const cancelBtn = document.getElementById('cancel-save-btn');
    const nameInput = document.getElementById('group-name-input');

    toggleBtn.addEventListener('click', () => {
        saveContainer.classList.add('visible');
        toggleBtn.style.display = 'none';
        nameInput.focus();
    });

    cancelBtn.addEventListener('click', () => {
        saveContainer.classList.remove('visible');
        toggleBtn.style.display = 'flex';
        nameInput.value = '';
    });

    confirmBtn.addEventListener('click', () => {
        const name = nameInput.value.trim() || "Untitled Group";
        saveCurrentWindow(name);
        // Reset UI
        saveContainer.classList.remove('visible');
        toggleBtn.style.display = 'flex';
        nameInput.value = '';
    });

    nameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            confirmBtn.click();
        }
    });
}

function loadGroups() {
    chrome.storage.local.get(['tabGroups'], (result) => {
        const groups = result.tabGroups || [];
        const listEl = document.getElementById('groups-list');
        listEl.innerHTML = '';

        if (groups.length === 0) {
            listEl.innerHTML = '<div class="empty-state">No saved groups yet.</div>';
            return;
        }

        // Sort by newest first
        groups.sort((a, b) => b.timestamp - a.timestamp);

        groups.forEach((group, index) => {
            const item = document.createElement('div');
            item.className = 'group-item';

            const dateObj = new Date(group.timestamp);
            const dateStr = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            const timeStr = dateObj.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

            const tabCount = group.tabs.length;
            const preview = group.tabs.slice(0, 3).map(t => t.title).join(', ');

            item.innerHTML = `
        <div class="group-header">
          <div class="group-info">
            <span class="group-name">${group.name}</span>
            <span class="group-date">${dateStr} • ${timeStr}</span>
          </div>
        </div>
        <div class="group-preview" title="${preview}">
          ${tabCount} tabs: ${preview}${group.tabs.length > 3 ? '...' : ''}
        </div>
        <div class="group-actions">
          <button class="action-btn restore-btn" data-index="${index}">
            Restore
          </button>
          <button class="action-btn delete-btn" data-index="${index}">
            Delete
          </button>
        </div>
      `;

            listEl.appendChild(item);
        });

        // Add event listeners for dynamic elements
        document.querySelectorAll('.restore-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                // Since we sorted the array, the index matches the sorted view
                restoreGroup(groups[e.target.dataset.index]);
            });
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                deleteGroup(groups[e.target.dataset.index]);
            });
        });
    });
}

function saveCurrentWindow(name) {
    chrome.windows.getCurrent({ populate: true }, (window) => {
        const tabs = window.tabs.map(t => ({
            url: t.url,
            title: t.title,
            favIconUrl: t.favIconUrl
        }));

        saveGroupToStorage(name, tabs);
    });
}

function saveGroupToStorage(name, tabs) {
    chrome.storage.local.get(['tabGroups'], (result) => {
        const groups = result.tabGroups || [];
        groups.push({
            name: name,
            timestamp: Date.now(),
            tabs: tabs
        });
        chrome.storage.local.set({ tabGroups: groups }, () => {
            loadGroups();
        });
    });
}

function restoreGroup(group) {
    const urls = group.tabs.map(t => t.url);
    chrome.windows.create({ url: urls });
}

function deleteGroup(groupToDelete) {
    if (!confirm(`Delete group "${groupToDelete.name}"?`)) return;

    chrome.storage.local.get(['tabGroups'], (result) => {
        let groups = result.tabGroups || [];
        // Filter by timestamp as a unique ID
        groups = groups.filter(g => g.timestamp !== groupToDelete.timestamp);
        chrome.storage.local.set({ tabGroups: groups }, () => {
            loadGroups();
        });
    });
}
