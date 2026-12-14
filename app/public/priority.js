// Priority ranking extension for PaymentFlowManager
// This script adds a priority ranking tab to the existing UI

(function() {
  'use strict';

  const PRIORITY_CONFIG = {
    impactScores: { low: 1, medium: 3, high: 5 },
    lineStoppageScore: 10,
    technicalScores: { low: 1, medium: 2, high: 3 },
    pricePenaltyPer10M: 1
  };

  function createPriorityTab() {
    // Wait for the main app to load (check for root element)
    const root = document.getElementById('root');
    if (!root) {
      setTimeout(createPriorityTab, 500);
      return;
    }

    // Look for existing tab container (likely a navigation bar)
    const navSelectors = ['nav', '[role="navigation"]', '.tabs', '.MuiTabs-root', '.flex'];
    let navContainer = null;
    for (const sel of navSelectors) {
      const el = document.querySelector(sel);
      if (el && el.children.length > 0) {
        navContainer = el;
        break;
      }
    }

    if (!navContainer) {
      console.warn('Priority tab: Could not find navigation container');
      return;
    }

    // Create tab button
    const tabButton = document.createElement('button');
    tabButton.className = 'px-4 py-2 text-sm font-medium rounded-t-lg border border-b-0 border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500';
    tabButton.textContent = 'اولویت‌بندی';
    tabButton.setAttribute('data-tab', 'priority');

    // Insert before the last tab (likely Settings)
    const lastChild = navContainer.lastElementChild;
    if (lastChild && lastChild.textContent.includes('تنظیمات')) {
      navContainer.insertBefore(tabButton, lastChild);
    } else {
      navContainer.appendChild(tabButton);
    }

    // Create content container
    const contentContainer = document.createElement('div');
    contentContainer.id = 'priority-content';
    contentContainer.className = 'hidden p-6 bg-white border border-slate-300 rounded-b-lg rounded-tr-lg';
    contentContainer.innerHTML = `
      <div class="mb-6">
        <h2 class="text-xl font-bold text-slate-800 mb-2">اولویت‌بندی درخواست‌های خرید</h2>
        <p class="text-slate-600 mb-4">درخواست‌ها بر اساس تأثیر بر تولید، توقف خط، اولویت فنی و قیمت برآورد شده رتبه‌بندی می‌شوند.</p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div class="bg-slate-50 p-4 rounded-lg">
            <h3 class="font-semibold text-slate-800 mb-2">امتیازدهی</h3>
            <ul class="text-sm text-slate-600 space-y-1">
              <li>• تأثیر بر تولید: کم (۱)، متوسط (۳)، زیاد (۵)</li>
              <li>• توقف خط: بله (۱۰)، خیر (۰)</li>
              <li>• اولویت فنی: کم (۱)، متوسط (۲)، زیاد (۳)</li>
              <li>• قیمت: هر ۱۰ میلیون تومان (۱-)</li>
            </ul>
          </div>
          <div class="bg-slate-50 p-4 rounded-lg">
            <h3 class="font-semibold text-slate-800 mb-2">فیلترها</h3>
            <div class="flex flex-wrap gap-2">
              <button class="filter-btn px-3 py-1 bg-white border border-slate-300 rounded text-sm" data-filter="all">همه</button>
              <button class="filter-btn px-3 py-1 bg-white border border-slate-300 rounded text-sm" data-filter="high">اولویت بالا</button>
              <button class="filter-btn px-3 py-1 bg-white border border-slate-300 rounded text-sm" data-filter="medium">اولویت متوسط</button>
              <button class="filter-btn px-3 py-1 bg-white border border-slate-300 rounded text-sm" data-filter="low">اولویت پایین</button>
            </div>
          </div>
        </div>
      </div>
      <div id="priority-table-container">
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200">
            <thead>
              <tr class="bg-slate-100">
                <th class="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">ردیف</th>
                <th class="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">عنوان درخواست</th>
                <th class="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">تأثیر تولید</th>
                <th class="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">توقف خط</th>
                <th class="px-4 py-3 text-right text-xs font-slate-700 uppercase tracking-wider">اولویت فنی</th>
                <th class="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">قیمت برآورد</th>
                <th class="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">امتیاز اولویت</th>
                <th class="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">وضعیت</th>
              </tr>
            </thead>
            <tbody id="priority-table-body" class="bg-white divide-y divide-slate-200">
              <!-- Data will be inserted here -->
            </tbody>
          </table>
        </div>
        <div id="priority-loading" class="text-center py-8 text-slate-500">در حال بارگذاری درخواست‌ها...</div>
        <div id="priority-empty" class="hidden text-center py-8 text-slate-500">هیچ درخواستی یافت نشد.</div>
      </div>
    `;

    // Find main content area
    const mainContent = document.querySelector('main') || document.querySelector('#root > div') || root;
    mainContent.appendChild(contentContainer);

    // Tab switching logic
    tabButton.addEventListener('click', () => {
      // Hide all other tab contents (simplistic)
      document.querySelectorAll('[id$="-content"]').forEach(el => el.classList.add('hidden'));
      contentContainer.classList.remove('hidden');
      // Update active tab styling
      document.querySelectorAll('nav button, .tabs button').forEach(btn => {
        btn.classList.remove('bg-indigo-50', 'border-indigo-500', 'text-indigo-700');
        btn.classList.add('bg-white', 'text-slate-700');
      });
      tabButton.classList.remove('bg-white', 'text-slate-700');
      tabButton.classList.add('bg-indigo-50', 'border-indigo-500', 'text-indigo-700');

      // Load data
      loadPriorityData();
    });

    // Filter buttons
    contentContainer.addEventListener('click', (e) => {
      if (e.target.classList.contains('filter-btn')) {
        const filter = e.target.dataset.filter;
        document.querySelectorAll('.filter-btn').forEach(btn => {
          btn.classList.remove('bg-indigo-100', 'border-indigo-500', 'text-indigo-700');
        });
        e.target.classList.add('bg-indigo-100', 'border-indigo-500', 'text-indigo-700');
        filterPriorityData(filter);
      }
    });

    console.log('Priority tab added successfully');
  }

  async function loadPriorityData() {
    const loading = document.getElementById('priority-loading');
    const empty = document.getElementById('priority-empty');
    const tbody = document.getElementById('priority-table-body');

    try {
      const response = await fetch('/api/requests/priority');
      if (!response.ok) throw new Error('Network response not ok');
      const data = await response.json();

      loading.classList.add('hidden');
      if (!data.requests || data.requests.length === 0) {
        empty.classList.remove('hidden');
        return;
      }
      empty.classList.add('hidden');

      tbody.innerHTML = '';
      data.requests.forEach((req, idx) => {
        const row = document.createElement('tr');
        const impactText = req.impactOnProduction ? { low: 'کم', medium: 'متوسط', high: 'زیاد' }[req.impactOnProduction] : 'تعیین نشده';
        const techText = req.technicalPriority ? { low: 'کم', medium: 'متوسط', high: 'زیاد' }[req.technicalPriority] : 'تعیین نشده';
        const stoppage = req.lineStoppage ? 'بله' : 'خیر';
        const price = req.estimatedPrice ? new Intl.NumberFormat('fa-IR').format(req.estimatedPrice) + ' تومان' : 'تعیین نشده';
        const score = req.priorityScore || 0;
        const status = req.status || 'در انتظار';

        let scoreClass = 'px-2 py-1 rounded text-xs font-semibold ';
        if (score >= 15) scoreClass += 'bg-red-100 text-red-800';
        else if (score >= 8) scoreClass += 'bg-yellow-100 text-yellow-800';
        else scoreClass += 'bg-green-100 text-green-800';

        row.innerHTML = `
          <td class="px-4 py-3 text-sm text-slate-800">${idx + 1}</td>
          <td class="px-4 py-3 text-sm text-slate-800 font-medium">${req.title || 'بدون عنوان'}</td>
          <td class="px-4 py-3 text-sm text-slate-800">${impactText}</td>
          <td class="px-4 py-3 text-sm text-slate-800">${stoppage}</td>
          <td class="px-4 py-3 text-sm text-slate-800">${techText}</td>
          <td class="px-4 py-3 text-sm text-slate-800">${price}</td>
          <td class="px-4 py-3 text-sm"><span class="${scoreClass}">${score}</span></td>
          <td class="px-4 py-3 text-sm text-slate-800">${status}</td>
        `;
        tbody.appendChild(row);
      });
    } catch (err) {
      console.error('Failed to load priority data:', err);
      loading.textContent = 'خطا در بارگذاری داده‌ها.';
    }
  }

  function filterPriorityData(filter) {
    const rows = document.querySelectorAll('#priority-table-body tr');
    rows.forEach(row => {
      const scoreCell = row.querySelector('td:nth-child(7) span');
      if (!scoreCell) return;
      const score = parseInt(scoreCell.textContent);
      let show = true;
      if (filter === 'high') show = score >= 15;
      else if (filter === 'medium') show = score >= 8 && score < 15;
      else if (filter === 'low') show = score < 8;
      row.style.display = show ? '' : 'none';
    });
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createPriorityTab);
  } else {
    createPriorityTab();
  }
})();