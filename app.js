// =========================================================================
// PHASE A: ANTI-PIRACY PROTECTION LAYER: HARDWARE-LOCKED LICENSE SYSTEM
// =========================================================================

const SECRET_SALT = "AYAB_COMMUNICATION_NIGERIA_2026_POS";

function generateHardwareID() {
    const info = [
        navigator.userAgent.replace(/[^a-zA-Z]/g, ""),
        screen.width,
        screen.height,
        navigator.hardwareConcurrency || 4,
        SECRET_SALT
    ].join("-");

    let hash = 0;
    for (let i = 0; i < info.length; i++) {
        hash = (hash << 5) - hash + info.charCodeAt(i);
        hash |= 0;
    }
    return "HWID-" + Math.abs(hash);
}

function isValidLicenseKey(hwid, inputtedKey) {
    let checkHash = 0;
    const validationString = hwid + SECRET_SALT + "LICENSED";
    for (let i = 0; i < validationString.length; i++) {
        checkHash = (checkHash << 5) - checkHash + validationString.charCodeAt(i);
        checkHash |= 0;
    }
    const correctKey = "KEY-" + Math.abs(checkHash);
    return inputtedKey === correctKey;
}

const currentDeviceHWID = generateHardwareID();
const savedLicenseKey = localStorage.getItem('ayab_license_key');

if (!savedLicenseKey || !isValidLicenseKey(currentDeviceHWID, savedLicenseKey)) {
    if (!window.location.href.includes('license.html')) {
        window.location.href = 'license.html';
    }
}

// =========================================================================
// THEME MANAGEMENT LAYER: DARK MODE SYSTEM
// =========================================================================

const savedTheme = localStorage.getItem('ayabAppTheme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);

function initializeThemeToggleControl() {
    const themeBtn = document.getElementById('darkModeToggle');
    if (!themeBtn) return;

    const activeTheme = document.documentElement.getAttribute('data-theme');
    themeBtn.innerText = activeTheme === 'dark' ? '☀️ Light Mode' : '🌓 Dark Mode';

    themeBtn.replaceWith(themeBtn.cloneNode(true));

    const freshThemeBtn = document.getElementById('darkModeToggle');
    freshThemeBtn.addEventListener('click', function () {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        let newTheme = 'light';

        if (currentTheme === 'light') {
            newTheme = 'dark';
            this.innerText = '☀️ Light Mode';
        } else {
            this.innerText = '🌓 Dark Mode';
        }

        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('ayabAppTheme', newTheme);
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeThemeToggleControl);
} else {
    initializeThemeToggleControl();
}

// =========================================================================
// SECURITY GUARD LAYER: ACCESS VERIFIER
// =========================================================================

const DEFAULT_WORKSHOP_USER = 'admin';
const DEFAULT_WORKSHOP_PASS = '12345';

if (localStorage.getItem('isRepairAppLoggedIn') !== 'true') {
    window.location.href = 'login.html';
}

if (!localStorage.getItem('workshop_user')) {
    localStorage.setItem('workshop_user', DEFAULT_WORKSHOP_USER);
    localStorage.setItem('workshop_pass', DEFAULT_WORKSHOP_PASS);
}

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
        if (confirm('Are you sure you want to log out of the Ayab Communication dashboard?')) {
            localStorage.removeItem('isRepairAppLoggedIn');
            window.location.href = 'login.html';
        }
    });
}

// =========================================================================
// CORE RETAIL DATABASE SCHEMAS & UTILITIES
// =========================================================================

let products = JSON.parse(localStorage.getItem('ayab_products_db')) || [];
let sales = JSON.parse(localStorage.getItem('ayab_sales_db')) || [];
let currentView = 'salesLog';
let editingProductId = null;

// UI Hooks
const productForm = document.getElementById('productForm');
const posCheckoutForm = document.getElementById('posCheckoutForm');
const inventoryTable = document.getElementById('inventoryTable');
const searchBox = document.getElementById('searchBox');
const tableHeaderRow = document.getElementById('tableHeaderRow');
const logHeading = document.getElementById('logHeading');
const settingsForm = document.getElementById('settingsForm');

// Section Containers
const formCard = document.getElementById('formCard');
const posPanel = document.getElementById('posPanel');
const logDataPanel = document.getElementById('logDataPanel');
const reportsPanel = document.getElementById('reportsPanel');
const settingsPanel = document.getElementById('settingsPanel');

// =========================================================================
// PHASE B: TAB VIEW SWITCHES & LIVE LOG FILTERS
// =========================================================================

function switchView(view) {
    currentView = view;

    if (document.getElementById('tabPOS')) document.getElementById('tabPOS').classList.toggle('active', view === 'pos');
    if (document.getElementById('tabInventory')) document.getElementById('tabInventory').classList.toggle('active', view === 'inventory');
    if (document.getElementById('tabSales')) document.getElementById('tabSales').classList.toggle('active', view === 'salesLog');
    if (document.getElementById('tabReports')) document.getElementById('tabReports').classList.toggle('active', view === 'reports');
    if (document.getElementById('tabSettings')) document.getElementById('tabSettings').classList.toggle('active', view === 'settings');

    if (formCard) formCard.style.display = 'none';
    if (posPanel) posPanel.style.display = 'none';
    if (logDataPanel) logDataPanel.style.display = 'none';
    if (reportsPanel) reportsPanel.style.display = 'none';
    if (settingsPanel) settingsPanel.style.display = 'none';

    if (view === 'settings') {
        if (settingsPanel) settingsPanel.style.display = 'block';
        if (document.getElementById('newUsername')) document.getElementById('newUsername').value = localStorage.getItem('workshop_user');
        if (document.getElementById('newPassword')) document.getElementById('newPassword').value = '';
        if (document.getElementById('confirmPassword')) document.getElementById('confirmPassword').value = '';
        if (document.getElementById('newAdminModePass')) document.getElementById('newAdminModePass').value = '';
    } else if (view === 'reports') {
        if (reportsPanel) reportsPanel.style.display = 'block';
        calculateFinancials();
    } else if (view === 'pos') {
        if (posPanel) posPanel.style.display = 'block';
        populatePOSDropdown();
    } else if (view === 'inventory') {
        if (formCard) formCard.style.display = 'block';
        if (logDataPanel) logDataPanel.style.display = 'block';
        if (logHeading) logHeading.innerText = "Product Stock Inventory";
        if (searchBox) searchBox.value = '';
        renderTable();
    } else if (view === 'salesLog') {
        if (logDataPanel) logDataPanel.style.display = 'block';
        if (logHeading) logHeading.innerText = "Sales Records History Log";
        if (searchBox) searchBox.value = '';
        renderTable();

        const bulkBtn = document.getElementById('bulkDeleteBtn');
        if (bulkBtn) {
            bulkBtn.replaceWith(bulkBtn.cloneNode(true));
            document.getElementById('bulkDeleteBtn').addEventListener('click', runBulkDelete30Days);
        }
    }
}

// =========================================================================
// POS CATALOG & CART MANAGEMENT
// =========================================================================

let posActiveCartArray = [];

function populatePOSDropdown(filterText = "") {
    const catalogGridContainer = document.getElementById('posProductCatalogGrid');
    const searchCountBadge = document.getElementById('searchMatchCount');
    if (!catalogGridContainer) return;

    catalogGridContainer.innerHTML = '';
    const cleanFilter = filterText.toLowerCase().trim();

    let availableProducts = products.filter(p => p.qty > 0);

    if (cleanFilter) {
        availableProducts = availableProducts.filter(prod =>
            prod.name.toLowerCase().includes(cleanFilter) ||
            prod.category.toLowerCase().includes(cleanFilter)
        );
    }

    if (searchCountBadge) {
        searchCountBadge.innerText = `Found ${availableProducts.length} matching items in stock registry.`;
    }

    if (availableProducts.length === 0) {
        catalogGridContainer.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 20px; color: #64748b;">No matching items found.</div>`;
        return;
    }

    availableProducts.forEach(prod => {
        const tileButton = document.createElement('div');
        tileButton.className = 'pos-product-tile';
        tileButton.innerHTML = `
            <div>
                <strong>${prod.name}</strong>
                <span class="category-badge" style="font-size:10px; padding:2px 6px;">${prod.category}</span>
            </div>
            <div>
                <div class="tile-price">₦${prod.price.toLocaleString()}</div>
                <div class="tile-stock">Available Stock: <b style="color: ${prod.qty <= 3 ? '#ef4444' : 'inherit'}">${prod.qty} units</b></div>
            </div>
        `;

        tileButton.addEventListener('click', function () {
            addItemToPOSCart(prod.id);
        });

        catalogGridContainer.appendChild(tileButton);
    });
}

function addItemToPOSCart(productId) {
    const originalProduct = products.find(p => p.id === productId);
    if (!originalProduct) return;

    const existingCartItem = posActiveCartArray.find(item => item.productId === productId);

    if (existingCartItem) {
        if (existingCartItem.quantityRequested >= originalProduct.qty) {
            alert(`❌ Stock limit reached! Only ${originalProduct.qty} units available in inventory.`);
            return;
        }
        existingCartItem.quantityRequested += 1;
    } else {
        posActiveCartArray.push({
            productId: originalProduct.id,
            productName: originalProduct.name,
            unitCost: originalProduct.cost,
            standardSellingPrice: originalProduct.price,
            actualSellingPrice: originalProduct.price,
            quantityRequested: 1
        });
    }
    renderPOSCartTable();
}

function renderPOSCartTable() {
    const tableBody = document.getElementById('posCartTableBody');
    const totalDisplay = document.getElementById('posCartGrandTotal');
    const badgeDisplay = document.getElementById('cartItemCountBadge');
    if (!tableBody) return;

    tableBody.innerHTML = '';
    let grandRunningTotalMath = 0;
    let totalItemsQuantityCount = 0;

    if (posActiveCartArray.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 30px; color: #64748b;">Cart is empty. Tap products to start.</td></tr>`;
        if (totalDisplay) totalDisplay.innerText = '₦0';
        if (badgeDisplay) badgeDisplay.innerText = '0 Items';
        return;
    }

    posActiveCartArray.forEach((item, index) => {
        const itemLineTotalCost = item.actualSellingPrice * item.quantityRequested;
        grandRunningTotalMath += itemLineTotalCost;
        totalItemsQuantityCount += item.quantityRequested;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <b>${item.productName}</b><br>
                <small style="color:#64748b;">Retail Guide: ₦${item.standardSellingPrice.toLocaleString()}</small>
            </td>
            <td>
                <input type="number" min="1" value="${item.quantityRequested}" style="width: 52px;" onchange="updateCartItemQty('${item.productId}', this.value)">
            </td>
            <td>
                <input type="number" min="0" value="${item.actualSellingPrice}" style="width: 85px; font-weight: bold; color: var(--success);" onchange="updateCartItemActualPrice('${item.productId}', this.value)">
            </td>
            <td style="text-align:center;">
                <button type="button" style="background:#ef4444; padding: 6px 8px; min-height: 34px; font-size:12px; color:white; border:none; border-radius:4px; cursor:pointer;" onclick="removeCartItemByIndex(${index})">🗑️</button>
            </td>
        `;
        tableBody.appendChild(row);
    });

    if (totalDisplay) totalDisplay.innerText = '₦' + grandRunningTotalMath.toLocaleString();
    if (badgeDisplay) badgeDisplay.innerText = `${totalItemsQuantityCount} Items`;
}

window.updateCartItemQty = function (productId, newQtyValue) {
    const parsedQuantity = parseInt(newQtyValue) || 1;
    const targetProduct = products.find(p => p.id === productId);
    const targetCartItem = posActiveCartArray.find(item => item.productId === productId);

    if (targetCartItem && targetProduct) {
        if (parsedQuantity > targetProduct.qty) {
            alert(`❌ Error: Maximum inventory exceeded. Only ${targetProduct.qty} units are in stock.`);
            targetCartItem.quantityRequested = targetProduct.qty;
        } else if (parsedQuantity < 1) {
            targetCartItem.quantityRequested = 1;
        } else {
            targetCartItem.quantityRequested = parsedQuantity;
        }
    }
    renderPOSCartTable();
};

window.updateCartItemActualPrice = function (productId, newPriceValue) {
    const parsedPrice = parseFloat(newPriceValue) || 0;
    const targetCartItem = posActiveCartArray.find(item => item.productId === productId);

    if (targetCartItem) {
        if (parsedPrice < targetCartItem.unitCost) {
            alert(`❌ Error: Selling price cannot go below the Wholesale Cost Price (₦${targetCartItem.unitCost.toLocaleString()})!`);
            targetCartItem.actualSellingPrice = targetCartItem.standardSellingPrice;
        } else {
            targetCartItem.actualSellingPrice = parsedPrice;
        }
    }
    renderPOSCartTable();
};

window.removeCartItemByIndex = function (index) {
    posActiveCartArray.splice(index, 1);
    renderPOSCartTable();
};

function setupPOSCheckoutFormAction() {
    const checkoutButton = document.getElementById('completeSaleBtn');
    if (!checkoutButton) return;

    checkoutButton.replaceWith(checkoutButton.cloneNode(true));
    const cleanCheckoutBtn = document.getElementById('completeSaleBtn');

    cleanCheckoutBtn.addEventListener('click', function (e) {
        e.preventDefault();

        if (posActiveCartArray.length === 0) {
            alert("❌ Transaction Rejected: Your retail checkout cart is empty!");
            return;
        }

        let clientName = document.getElementById('posCustomerName') ? document.getElementById('posCustomerName').value.trim() : "";
        if (!clientName) clientName = "Walk-in Customer";

        let totalItemsInCartCount = 0;
        let grandRunningTotalMoneyMath = 0;
        posActiveCartArray.forEach(item => {
            totalItemsInCartCount += item.quantityRequested;
            grandRunningTotalMoneyMath += (item.actualSellingPrice * item.quantityRequested);
        });

        const userConfirmationResponse = confirm(
            `📊 Ayab Communication - Confirm Checkout\n\n` +
            `Total Items to Sell: ${totalItemsInCartCount}\n` +
            `Grand Total Amount: ₦${grandRunningTotalMoneyMath.toLocaleString()}\n\n` +
            `Click "OK" to deduct stock and generate the receipt, or click "Cancel" to go back.`
        );

        if (!userConfirmationResponse) {
            return;
        }

        const collectiveReceiptId = 'REC-' + Math.floor(10000 + Math.random() * 90000);
        const systemTimestampString = new Date().toISOString().replace('T', ' ').substring(0, 19);

        posActiveCartArray.forEach(cartItem => {
            const liveInventoryProductRef = products.find(p => p.id === cartItem.productId);
            if (liveInventoryProductRef) {
                liveInventoryProductRef.qty -= cartItem.quantityRequested;

                const logRecord = {
                    saleId: collectiveReceiptId,
                    dateSold: systemTimestampString,
                    productId: cartItem.productId,
                    productName: cartItem.productName,
                    unitPrice: cartItem.actualSellingPrice,
                    unitCost: cartItem.unitCost,
                    quantitySold: cartItem.quantityRequested,
                    customer: clientName,
                    totalPaid: cartItem.actualSellingPrice * cartItem.quantityRequested
                };
                sales.unshift(logRecord);
            }
        });

        showMultiItemReceipt(collectiveReceiptId, systemTimestampString, clientName);

        posActiveCartArray = [];
        if (document.getElementById('posCustomerName')) document.getElementById('posCustomerName').value = "";
        if (document.getElementById('posProductSearch')) document.getElementById('posProductSearch').value = "";

        saveAndRefresh();
        renderPOSCartTable();
    });
}

function showMultiItemReceipt(receiptId, dateString, customerName) {
    if (document.getElementById('recId')) document.getElementById('recId').innerText = receiptId;
    if (document.getElementById('recDate')) document.getElementById('recDate').innerText = dateString;
    if (document.getElementById('recName')) document.getElementById('recName').innerText = customerName;

    const itemDetailsLine = document.getElementById('recItemDetails');
    const qtyPriceLine = document.getElementById('recQtyPrice');
    const grandTotalLine = document.getElementById('recTotal');

    const itemsInThisReceipt = sales.filter(s => s.saleId === receiptId);

    let descriptiveStringAccumulator = "";
    let costBreakdownStringAccumulator = "";
    let checkoutGrandMoneySum = 0;

    itemsInThisReceipt.forEach(item => {
        descriptiveStringAccumulator += `${item.productName}<br>`;
        costBreakdownStringAccumulator += `${item.quantitySold} x ₦${item.unitPrice.toLocaleString()}<br>`;
        checkoutGrandMoneySum += item.totalPaid;
    });

    if (itemDetailsLine) itemDetailsLine.innerHTML = descriptiveStringAccumulator;
    if (qtyPriceLine) qtyPriceLine.innerHTML = costBreakdownStringAccumulator;
    if (grandTotalLine) grandTotalLine.innerText = '₦' + checkoutGrandMoneySum.toLocaleString();

    if (document.getElementById('receiptPopup')) document.getElementById('receiptPopup').style.display = 'block';
    if (document.getElementById('overlay')) document.getElementById('overlay').style.display = 'block';
}

window.reprintReceipt = function (id) {
    const saleMatch = sales.find(s => s.saleId === id);
    if (saleMatch) {
        showMultiItemReceipt(saleMatch.saleId, saleMatch.dateSold, saleMatch.customer);
    }
};

function closeReceipt() {
    if (document.getElementById('receiptPopup')) document.getElementById('receiptPopup').style.display = 'none';
    if (document.getElementById('overlay')) document.getElementById('overlay').style.display = 'none';
}

// =========================================================================
// SAFE CORE STORAGE REFRESH PIPELINE
// =========================================================================

function saveAndRefresh() {
    localStorage.setItem('ayab_products_db', JSON.stringify(products));
    localStorage.setItem('ayab_sales_db', JSON.stringify(sales));

    populatePOSDropdown();

    if (currentView === 'inventory' || currentView === 'salesLog') {
        renderTable();
    } else if (currentView === 'reports') {
        calculateFinancials();
    }
}

function renderTable() {
    if (currentView === 'settings' || currentView === 'pos' || currentView === 'reports') return;

    if (inventoryTable) inventoryTable.innerHTML = '';
    const searchTerm = searchBox ? searchBox.value.toLowerCase() : '';
    const archiveSummaryBanner = document.getElementById('archiveSummaryBanner');

    let filteredData = [];

    if (currentView === 'inventory') {
        filteredData = [...products];
        if (searchTerm) {
            filteredData = filteredData.filter(p =>
                p.id.toLowerCase().includes(searchTerm) ||
                p.name.toLowerCase().includes(searchTerm) ||
                p.category.toLowerCase().includes(searchTerm)
            );
        }
        if (archiveSummaryBanner) archiveSummaryBanner.style.display = 'none';

        if (tableHeaderRow) {
            tableHeaderRow.innerHTML = `
                <th>Product ID</th>
                <th>Item Name Details</th>
                <th>Category</th>
                <th>Cost Price</th>
                <th>Retail Selling</th>
                <th>Stock Qty</th>
                <th>Actions</th>
            `;
        }

        if (filteredData.length === 0) {
            if (inventoryTable) inventoryTable.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 30px; color: #64748b;">No products found in stock data registry.</td></tr>`;
            return;
        }

        filteredData.forEach(prod => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><span class="id-badge">${prod.id}</span></td>
                <td><strong>${prod.name}</strong><br><small style="color:gray;">Added: ${prod.dateAdded}</small></td>
                <td><span class="category-badge">${prod.category}</span></td>
                <td>₦${prod.cost.toLocaleString()}</td>
                <td>₦${prod.price.toLocaleString()}</td>
                <td><b style="color: ${prod.qty <= 3 ? '#ef4444' : 'inherit'}">${prod.qty} units</b></td>
                <td>
                    <div style="display: flex; gap: 6px; flex-wrap: nowrap;">
                        <button class="print-btn" onclick="startEditProduct('${prod.id}')" style="background-color: #f59e0b; color: white;">✏️ Edit</button>
                        <button class="action-btn" onclick="deleteProduct('${prod.id}')" style="background-color: #ef4444; color: white;">🗑️ Delete</button>
                    </div>
                </td>
            `;
            if (inventoryTable) inventoryTable.appendChild(row);
        });
    } else if (currentView === 'salesLog') {
        filteredData = [...sales];
        if (searchTerm) {
            filteredData = filteredData.filter(s =>
                s.saleId.toLowerCase().includes(searchTerm) ||
                s.productName.toLowerCase().includes(searchTerm) ||
                s.customer.toLowerCase().includes(searchTerm)
            );
        }

        let totalRevenue = 0;
        filteredData.forEach(s => totalRevenue += s.totalPaid);

        const countNode = document.getElementById('archiveCount');
        const financesNode = document.getElementById('archiveFinancesTotal');
        if (countNode) countNode.innerText = filteredData.length;
        if (financesNode) financesNode.innerText = '₦' + totalRevenue.toLocaleString();
        if (archiveSummaryBanner) archiveSummaryBanner.style.display = 'flex';

        if (tableHeaderRow) {
            tableHeaderRow.innerHTML = `
                <th>Receipt ID</th>
                <th>Timestamp</th>
                <th>Item Details</th>
                <th>Buyer Name</th>
                <th>Total Paid</th>
                <th>Actions</th>
            `;
        }

        if (filteredData.length === 0) {
            if (inventoryTable) inventoryTable.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 30px; color: #64748b;">No sales records registered yet.</td></tr>`;
            return;
        }

        filteredData.forEach(sale => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><span class="id-badge archive-badge">${sale.saleId}</span></td>
                <td><small>${sale.dateSold}</small></td>
                <td><strong>${sale.productName}</strong><br><small style="color:gray;">Sold at: ${sale.quantitySold} x ₦${sale.unitPrice.toLocaleString()}</small></td>
                <td>${sale.customer}</td>
                <td><b style="color: var(--success);">₦${sale.totalPaid.toLocaleString()}</b></td>
                <td>
                    <button class="print-btn" onclick="reprintReceipt('${sale.saleId}')">🎫 Receipt</button>
                </td>
            `;
            if (inventoryTable) inventoryTable.appendChild(row);
        });
    }
}

if (searchBox) searchBox.addEventListener('input', renderTable);

function startEditProduct(id) {
    const prod = products.find(p => p.id === id);
    if (prod) {
        window.editingProductId = prod.id;
        document.getElementById('productName').value = prod.name;
        document.getElementById('productCategory').value = prod.category;
        document.getElementById('wholesaleCost').value = prod.cost;
        document.getElementById('retailPrice').value = prod.price;
        document.getElementById('stockQuantity').value = prod.qty;

        const subBtn = document.getElementById('productSubmitBtn');
        if (subBtn) {
            subBtn.innerText = "💾 Save Product Changes";
            subBtn.style.backgroundColor = "#f59e0b";
        }
        if (formCard) formCard.scrollIntoView({ behavior: 'smooth' });
    }
}

function deleteProduct(id) {
    if (confirm('Are you absolutely sure you want to permanently delete this product from the inventory stock database?')) {
        products = products.filter(p => p.id !== id);
        saveAndRefresh();
    }
}

if (settingsForm) {
    settingsForm.addEventListener('submit', function (e) {
        e.preventDefault();

        const userIn = document.getElementById('newUsername').value.trim();
        const generalPassIn = document.getElementById('newPassword').value;
        const confirmPassIn = document.getElementById('confirmPassword').value;
        const adminPassIn = document.getElementById('newAdminModePass') ? document.getElementById('newAdminModePass').value : '';

        if (generalPassIn.length > 0 && generalPassIn !== confirmPassIn) {
            alert("❌ Error: New Password and Confirm Password do not match!");
            return;
        }

        localStorage.setItem('workshop_user', userIn);
        if (generalPassIn.length > 0) {
            localStorage.setItem('workshop_pass', generalPassIn);
        }

        if (adminPassIn.length > 0) {
            localStorage.setItem('admin_mode_pass', adminPassIn);
        }

        alert("✔️ Access Credentials Updated Successfully!");
        switchView('salesLog');
    });
}

// =========================================================================
// PHASE D: FINANCIAL ANALYTICS & INTEGRATED BACKUP UTILITIES
// =========================================================================

function calculateFinancials() {
    if (!document.getElementById('reportsPanel') || document.getElementById('reportsPanel').style.display === 'none') return;

    let assetInventoryValue = 0;
    let wholesaleCapitalTied = 0;
    let lowStockCount = 0;
    let totalStockUnits = 0;
    let dynamicRevenueTotal = 0;
    let dynamicProfitTotal = 0;
    const stockByCategory = {};

    products.forEach(prod => {
        const qtyNum = Number(prod.qty) || 0;
        const catName = (prod.category || 'Uncategorized').trim() || 'Uncategorized';
        assetInventoryValue += (prod.price * qtyNum);
        wholesaleCapitalTied += (prod.cost * qtyNum);
        totalStockUnits += qtyNum;
        stockByCategory[catName] = (stockByCategory[catName] || 0) + qtyNum;
        if (qtyNum <= 3) {
            lowStockCount++;
        }
    });

    const periodFilterNode = document.getElementById('financialPeriodFilter');
    const filterType = periodFilterNode ? periodFilterNode.value : 'all';
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

    sales.forEach(sale => {
        const transactionDate = new Date(sale.dateSold);
        if (isNaN(transactionDate.getTime())) return;

        let matchCriteria = false;

        if (filterType === 'all') {
            matchCriteria = true;
        } else if (filterType === 'today') {
            matchCriteria = (transactionDate >= startOfToday);
        } else if (filterType === 'week') {
            matchCriteria = (transactionDate >= startOfWeek);
        } else if (filterType === 'month') {
            matchCriteria = (transactionDate >= startOfMonth);
        } else if (filterType === 'custom') {
            const userStartInput = document.getElementById('analyticsStartDate') ? document.getElementById('analyticsStartDate').value : '';
            const userEndInput = document.getElementById('analyticsEndDate') ? document.getElementById('analyticsEndDate').value : '';

            if (userStartInput && userEndInput) {
                const customStartBoundary = new Date(userStartInput);
                customStartBoundary.setHours(0, 0, 0, 0);

                const customEndBoundary = new Date(userEndInput);
                customEndBoundary.setHours(23, 59, 59, 999);

                matchCriteria = (transactionDate >= customStartBoundary && transactionDate <= customEndBoundary);
            } else {
                matchCriteria = true;
            }
        }

        if (matchCriteria) {
            dynamicRevenueTotal += sale.totalPaid;
            const unitProfitMargin = sale.unitPrice - sale.unitCost;
            dynamicProfitTotal += (unitProfitMargin * sale.quantitySold);
        }
    });

    if (document.getElementById('statPipeline')) document.getElementById('statPipeline').innerText = '₦' + assetInventoryValue.toLocaleString();
    if (document.getElementById('statDeposits')) document.getElementById('statDeposits').innerText = '₦' + wholesaleCapitalTied.toLocaleString();
    if (document.getElementById('statOutstanding')) document.getElementById('statOutstanding').innerText = lowStockCount.toLocaleString();
    if (document.getElementById('statDailyProfit')) document.getElementById('statDailyProfit').innerText = '₦' + dynamicProfitTotal.toLocaleString();
    if (document.getElementById('statTotalStock')) document.getElementById('statTotalStock').innerText = totalStockUnits.toLocaleString();

    const categoryBreakdownEl = document.getElementById('categoryStockBreakdown');
    if (categoryBreakdownEl) {
        const categories = Object.keys(stockByCategory).sort((a, b) => a.localeCompare(b));
        if (categories.length === 0) {
            categoryBreakdownEl.innerHTML = '<p style="color: #64748b; font-size: 14px; margin: 0;">No stock items available.</p>';
        } else {
            categoryBreakdownEl.innerHTML = categories.map(cat => `
                <div class="stat-card box-blue">
                    <h4>📂 ${cat}</h4>
                    <div class="stat-num">${stockByCategory[cat].toLocaleString()}</div>
                    <p>Total stock units in ${cat}</p>
                </div>
            `).join('');
        }
    }

    const labelMapping = {
        'all': 'Accumulated lifetime net earnings',
        'today': "Profits generated today alone",
        'week': "Profits accumulated this week",
        'month': "Profits accumulated this month",
        'custom': "Profits inside your chosen calendar window"
    };
    if (document.getElementById('statTodayDate')) document.getElementById('statTodayDate').innerText = labelMapping[filterType] || '';
}

function toggleCustomDates(selectedValue) {
    const customContainer = document.getElementById('customDateInputs');
    if (customContainer) {
        customContainer.style.display = (selectedValue === 'custom') ? 'flex' : 'none';
    }
}

function runBulkDelete30Days() {
    if (confirm('🚨 Warning: Are you sure you want to clear sales history records older than 30 days from this device memory?')) {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        sales = sales.filter(sale => {
            const saleDate = new Date(sale.dateSold);
            return saleDate >= thirtyDaysAgo;
        });

        saveAndRefresh();
        alert('🗑️ Sales history records older than 30 days have been cleared.');
    }
}

// =========================================================================
// APP SYSTEM INITIALIZATION WRAPPER
// =========================================================================

window.addEventListener('load', function () {
    const themeBtn = document.getElementById('darkModeToggle');
    if (themeBtn) {
        themeBtn.innerText = savedTheme === 'dark' ? '☀️ Light Mode' : '🌓 Dark Mode';
    }

    const posProductSearch = document.getElementById('posProductSearch');
    if (posProductSearch) {
        posProductSearch.addEventListener('input', function () {
            populatePOSDropdown(this.value);
        });
    }

    // Export Database Backup File Routine
    const exportBtn = document.getElementById('exportBtn');
    const importBtn = document.getElementById('importBtn');
    const importFileInput = document.getElementById('importFile');

    if (exportBtn) {
        exportBtn.addEventListener('click', function () {
            if (products.length === 0 && sales.length === 0) {
                alert("❌ Cannot export. Your inventory database and sales logs are completely empty!");
                return;
            }
            const backupPackage = { ayabProducts: products, ayabSales: sales };
            const dateStr = new Date().toISOString().slice(0, 10);
            const fileName = `ayab_comm_backup_${dateStr}.json`;
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupPackage));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", fileName);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
        });
    }

    // Import & Restore Database Backup File Routine
    if (importBtn) {
        importBtn.addEventListener('click', function () {
            const selectedFile = importFileInput ? importFileInput.files[0] : null;
            if (!selectedFile) {
                alert("⚠️ Please choose a valid backup file first!");
                return;
            }

            const fileReader = new FileReader();
            fileReader.onload = function (event) {
                try {
                    const parsedData = JSON.parse(event.target.result);
                    const restoredProducts = parsedData.ayabProducts || parsedData.products;
                    const restoredSales = parsedData.ayabSales || parsedData.sales;

                    if (restoredProducts && restoredSales) {
                        if (confirm("🔄 Confirm Restore? This action will permanently overwrite all current inventory items and sales logs.")) {
                            products = restoredProducts;
                            sales = restoredSales;
                            localStorage.setItem('ayab_products_db', JSON.stringify(products));
                            localStorage.setItem('ayab_sales_db', JSON.stringify(sales));

                            alert("✔️ Database Restored Successfully!");
                            importFileInput.value = '';
                            saveAndRefresh();
                            switchView('salesLog');
                        }
                    } else {
                        alert("❌ Error: Invalid format. This backup file is missing required database validation headers.");
                    }
                } catch (error) {
                    alert("❌ Error: Corrupted file. Unable to safely parse structural data arrays.");
                }
            };
            fileReader.readAsText(selectedFile);
        });
    }

    populatePOSDropdown();
    setupPOSCheckoutFormAction();
    switchView('salesLog');
});
