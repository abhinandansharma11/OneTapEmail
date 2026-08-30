// ============================================================================
// INITIALIZATION
// ============================================================================

let scheduledTime = null;

// Initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
  console.log('OneTap Email Sender initialized');
  initEditor();
  setupEventListeners();
  checkAuthStatus();
  updateRecipientCount();
});

// ============================================================================
// RICH TEXT EDITOR - Initialize Quill
// ============================================================================
let editor;

function initEditor() {
  const editorDiv = document.getElementById('editor');
  
  // Create a simple contenteditable editor with basic formatting
  setupContentEditableEditor();
}

function setupContentEditableEditor() {
  const boldBtn = document.getElementById('boldBtn');
  const italicBtn = document.getElementById('italicBtn');
  const underlineBtn = document.getElementById('underlineBtn');
  const linkBtn = document.getElementById('linkBtn');
  const bulletBtn = document.getElementById('bulletBtn');
  const editor = document.getElementById('editor');

  boldBtn.addEventListener('click', (e) => {
    e.preventDefault();
    document.execCommand('bold', false, null);
    editor.focus();
  });

  italicBtn.addEventListener('click', (e) => {
    e.preventDefault();
    document.execCommand('italic', false, null);
    editor.focus();
  });

  underlineBtn.addEventListener('click', (e) => {
    e.preventDefault();
    document.execCommand('underline', false, null);
    editor.focus();
  });

  linkBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const url = prompt('Enter URL:');
    if (url) {
      document.execCommand('createLink', false, url);
    }
    editor.focus();
  });

  bulletBtn.addEventListener('click', (e) => {
    e.preventDefault();
    document.execCommand('insertUnorderedList', false, null);
    editor.focus();
  });
}

// ============================================================================
// EVENT LISTENERS - Setup all form interactions
// ============================================================================
function setupEventListeners() {
  const form = document.getElementById('emailForm');
  const sendBtn = document.getElementById('sendBtn');
  const scheduleBtn = document.getElementById('scheduleBtn');
  const scheduleMenu = document.getElementById('scheduleMenu');
  const recipients = document.getElementById('recipients');
  const attachments = document.getElementById('attachments');
  const fileUploadLabel = document.querySelector('.file-upload-label');
  const customScheduleBtn = document.getElementById('customScheduleBtn');

  // Form submission
  form.addEventListener('submit', handleSendEmail);

  // Recipients count update
  recipients.addEventListener('input', updateRecipientCount);

  // Schedule button toggle
  scheduleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    scheduleMenu.classList.toggle('hidden');
  });

  // Schedule options
  document.querySelectorAll('.schedule-option').forEach(btn => {
    btn.addEventListener('click', handleScheduleOption);
  });

  // Custom schedule button
  customScheduleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const customDateTime = document.getElementById('customDateTime');
    if (customDateTime.value) {
      scheduledTime = new Date(customDateTime.value);
      showToast(`Email scheduled for ${scheduledTime.toLocaleString()}`, 'success');
      scheduleMenu.classList.add('hidden');
    } else {
      showToast('Please select a date and time', 'error');
    }
  });

  // File upload
  attachments.addEventListener('change', handleFileUpload);

  // Drag and drop
  fileUploadLabel.addEventListener('dragover', (e) => {
    e.preventDefault();
    fileUploadLabel.style.borderColor = 'var(--primary-blue)';
    fileUploadLabel.style.backgroundColor = 'rgba(31, 143, 232, 0.05)';
  });

  fileUploadLabel.addEventListener('dragleave', () => {
    fileUploadLabel.style.borderColor = 'var(--border-gray)';
    fileUploadLabel.style.backgroundColor = 'var(--secondary-gray)';
  });

  fileUploadLabel.addEventListener('drop', (e) => {
    e.preventDefault();
    fileUploadLabel.style.borderColor = 'var(--border-gray)';
    fileUploadLabel.style.backgroundColor = 'var(--secondary-gray)';
    
    const files = e.dataTransfer.files;
    attachments.files = files;
    handleFileUpload();
  });

  // Close schedule menu on outside click
  document.addEventListener('click', (e) => {
    if (!scheduleBtn.contains(e.target) && !scheduleMenu.contains(e.target)) {
      scheduleMenu.classList.add('hidden');
    }
  });
}

// ============================================================================
// RECIPIENT COUNT - Update live count
// ============================================================================
function updateRecipientCount() {
  const recipients = document.getElementById('recipients').value;
  const count = recipients
    .split(/[,\n]/)
    .map(r => r.trim())
    .filter(r => r.length > 0 && r.includes('@')).length;

  const countElement = document.getElementById('recipientCount');
  countElement.textContent = `${count} recipient${count !== 1 ? 's' : ''} detected`;
  countElement.style.color = count > 0 ? 'var(--success-green)' : 'var(--text-secondary)';
}

// ============================================================================
// FILE UPLOAD - Handle file selection and display
// ============================================================================
function handleFileUpload() {
  const attachments = document.getElementById('attachments');
  const attachmentsList = document.getElementById('attachmentsList');
  attachmentsList.innerHTML = '';

  const files = attachments.files;
  if (files.length === 0) return;

  for (let file of files) {
    const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);
    const item = document.createElement('div');
    item.className = 'attachment-item';
    item.innerHTML = `
      <div class="attachment-info">
        <i class="fas fa-file"></i>
        <div>
          <div class="attachment-name">${file.name}</div>
          <div class="attachment-size">${sizeInMB} MB</div>
        </div>
      </div>
      <button type="button" class="remove-attachment" data-filename="${file.name}">
        <i class="fas fa-times"></i>
      </button>
    `;
    attachmentsList.appendChild(item);
  }

  // Add remove handlers
  document.querySelectorAll('.remove-attachment').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const filename = btn.getAttribute('data-filename');
      const dataTransfer = new DataTransfer();
      
      // Re-add all files except the one being removed
      for (let file of files) {
        if (file.name !== filename) {
          dataTransfer.items.add(file);
        }
      }
      
      attachments.files = dataTransfer.files;
      handleFileUpload();
    });
  });
}

// ============================================================================
// SCHEDULE SEND - Handle schedule options
// ============================================================================
function handleScheduleOption(e) {
  e.preventDefault();
  const option = e.currentTarget.getAttribute('data-time');
  const now = new Date();
  let time;

  if (option === 'tomorrow-morning') {
    time = new Date(now);
    time.setDate(time.getDate() + 1);
    time.setHours(8, 0, 0, 0);
  } else if (option === 'tomorrow-afternoon') {
    time = new Date(now);
    time.setDate(time.getDate() + 1);
    time.setHours(14, 0, 0, 0);
  }

  if (time) {
    scheduledTime = time;
    document.getElementById('scheduleMenu').classList.add('hidden');
    showToast(`Email scheduled for ${time.toLocaleString()}`, 'success');
  }
}

// ============================================================================
// AUTHENTICATION - Check Gmail connection status
// ============================================================================
async function checkAuthStatus() {
  try {
    const response = await fetch('/api/auth-status');
    const data = await response.json();

    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.status-text');
    const fromInput = document.getElementById('from');

    if (data.authenticated && data.gmailUser) {
      statusDot.classList.add('authenticated');
      statusText.textContent = 'Gmail connected';
      statusText.style.color = 'var(--success-green)';
      
      // Auto-populate From field with authenticated Gmail address
      fromInput.value = data.gmailUser;
      fromInput.setAttribute('readonly', 'readonly');
      fromInput.style.backgroundColor = '#f1f3f4';
      fromInput.style.cursor = 'not-allowed';
      fromInput.title = `Authenticated as ${data.gmailUser}`;
    } else {
      statusDot.classList.remove('authenticated');
      statusText.textContent = 'Click to connect Gmail';
      statusText.style.cursor = 'pointer';
      statusText.style.color = 'var(--error-red)';
      statusText.addEventListener('click', () => window.location.href = '/auth');
      fromInput.removeAttribute('readonly');
      fromInput.style.backgroundColor = '#fff';
      fromInput.style.cursor = 'auto';
    }
  } catch (error) {
    console.error('Error checking auth status:', error);
  }
}

// ============================================================================
// SEND EMAIL - Main handler for sending emails
// ============================================================================
async function handleSendEmail(e) {
  e.preventDefault();

  // Validation
  const from = document.getElementById('from').value.trim();
  const cc = document.getElementById('cc').value.trim();
  const subject = document.getElementById('subject').value.trim();
  const body = document.getElementById('editor').innerHTML.trim();
  const recipients = document.getElementById('recipients').value.trim();
  const attachments = document.getElementById('attachments').files;

  if (!from || !recipients || !subject || !body) {
    showToast('Please fill in all required fields', 'error');
    return;
  }

  // Parse recipients
  const recipientList = recipients
    .split(/[,\n]/)
    .map(r => r.trim())
    .filter(r => r.length > 0 && r.includes('@'));

  if (recipientList.length === 0) {
    showToast('Please enter valid recipient email addresses', 'error');
    return;
  }

  // Show loading
  showLoading();

  try {
    // Prepare form data
    const formData = new FormData();
    formData.append('from', from);
    formData.append('recipients', recipients);
    formData.append('cc', cc);
    formData.append('subject', subject);
    formData.append('body', body);
    
    // Add files
    for (let file of attachments) {
      formData.append('attachments', file);
    }

    // Add scheduled time if set
    if (scheduledTime) {
      formData.append('scheduledTime', scheduledTime.toISOString());
    }

    // Send request
    const response = await fetch('/send', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();

    hideLoading();

    if (response.ok && result.success) {
      if (scheduledTime) {
        showToast(
          `✓ Emails scheduled successfully for ${scheduledTime.toLocaleString()}`,
          'success'
        );
      } else {
        showToast(
          `✓ ${result.summary.successful}/${result.summary.total} emails sent successfully!`,
          'success'
        );
      }

      // Reset form
      resetForm();
      scheduledTime = null;
    } else {
      showToast(`✗ Error: ${result.error}`, 'error');
    }
  } catch (error) {
    console.error('Send error:', error);
    hideLoading();
    showToast(`✗ Failed to send emails: ${error.message}`, 'error');
  }
}

// ============================================================================
// UI HELPERS - Toast, loading, form reset
// ============================================================================

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');
  const toastIcon = document.getElementById('toastIcon');

  toastMessage.textContent = message;
  toast.className = `toast ${type}`;
  toastIcon.className = type === 'success' 
    ? 'fas fa-check-circle' 
    : 'fas fa-exclamation-circle';

  toast.classList.remove('hidden');

  // Auto-close after 5 seconds
  setTimeout(closeToast, 5000);
}

function closeToast() {
  const toast = document.getElementById('toast');
  toast.classList.add('hidden');
}

function showLoading() {
  const overlay = document.getElementById('loadingOverlay');
  overlay.classList.remove('hidden');
}

function hideLoading() {
  const overlay = document.getElementById('loadingOverlay');
  overlay.classList.add('hidden');
}

function resetForm() {
  document.getElementById('emailForm').reset();
  document.getElementById('editor').innerHTML = '';
  document.getElementById('attachmentsList').innerHTML = '';
  document.getElementById('recipients').focus();
  updateRecipientCount();
}

// ============================================================================
// KEYBOARD SHORTCUTS
// ============================================================================
document.addEventListener('keydown', (e) => {
  // Ctrl/Cmd + Enter to send
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (document.activeElement === document.getElementById('editor')) {
      document.getElementById('emailForm').dispatchEvent(new Event('submit'));
    }
  }
});

// ============================================================================
// CONSOLE WELCOME MESSAGE
// ============================================================================
console.log(
  `%c🚀 OneTap Bulk Email Sender\n%cVersion 1.0.0`,
  'font-size: 18px; font-weight: bold; color: #1f8fe8;',
  'font-size: 12px; color: #5f6368;'
);
