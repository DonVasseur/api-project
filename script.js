function createInstance(baseUrl) {
    return async function(endpoint, method = "GET", body = null) {
        const token = localStorage.getItem("jwtToken");

        const options = {
            method: method,
            headers: {
                ...(body && { "Content-Type": "application/json" }),
                ...(token && { "Authorization": `Bearer ${token}` })
            }
        };
        if (body) {
            options.body = JSON.stringify(body);
        }

        const response = await fetch(`${baseUrl}${endpoint}`, options);
        
        if (!response.ok) {
            let errorMessage = `API Error: ${response.status}`;
            try {
                const errorData = await response.json();
                console.error("DETAILED SERVER ERROR:", errorData); 
                errorMessage = errorData.message || errorData.title || JSON.stringify(errorData) || errorMessage;
            } catch (e) {}
            throw new Error(errorMessage);
        }
        
        if (response.status === 204) return null;
        return await response.json();
    };
}

const ins = createInstance("https://localhost:7285/api/");

function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach(section => {
        section.classList.remove('active');
        section.classList.add('hidden');
    });
    document.getElementById(viewId).classList.remove('hidden');
    document.getElementById(viewId).classList.add('active');

    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    
    if(viewId === 'home-view') { document.getElementById('nav-home').classList.add('active'); displayProducts(); }
    if(viewId === 'cart-view') { document.getElementById('nav-cart').classList.add('active'); loadCart(); }
    if(viewId === 'orders-view') { document.getElementById('nav-orders').classList.add('active'); loadOrders(); }
    if (viewId === 'admin-view') { document.getElementById('nav-admin').classList.add('active'); loadAdminProducts(); loadAdminCategories();
    }

    loadAdminProducts();
}

async function displayProducts(searchTerm = "") {
    const outputElement = document.getElementById('output');
    outputElement.innerHTML = `<div class="system-message">WAIT...</div>`;

    try {
        const endpoint = searchTerm 
            ? `products/search?searchTerm=${encodeURIComponent(searchTerm)}`
            : "products/show-products";

        const result = await ins(endpoint); 
        outputElement.innerHTML = ""; 

        const products = result.value || result; 

        if (!products || products.length === 0) {
            outputElement.innerHTML = `<div class="system-message">0 ENTRIES FOUND.</div>`;
            return;
        }

        console.log("RAW BACKEND PRODUCT DATA:", products[0]);

        products.forEach(product => {
            const productCard = document.createElement('div');
            productCard.className = "product-card";

            const pId = product.id ?? product.Id ?? product.productId ?? product.ProductId;
            const pName = product.name ?? product.Name ?? "Unknown Tech Item";
            const pPrice = product.price ?? product.Price ?? 0;
            const pDesc = product.description ?? product.Description ?? "No documentation provided for this hardware component.";

            let dynamicImageUrl = "";
            const lowerName = pName.toLowerCase();

            if (lowerName.includes("dell") || lowerName.includes("laptop") || lowerName.includes("computer")) {
                dynamicImageUrl = "https://i.dell.com/is/image/DellContent/content/dam/ss2/product-images/dell-client-products/notebooks/dell-plus/db16255/media-gallery/non-touch/laptop-dell-plus-db16255nt-ice-bl-fpr-gallery-5.psd?fmt=png-alpha&pscan=auto&scl=1&hei=804&wid=979&qlt=100,1&resMode=sharp2&size=979,804&chrss=full";
            } else if (lowerName.includes("iphone")) {
                dynamicImageUrl = "https://www.techadvisor.com/wp-content/uploads/2026/06/iPhone-18-Pro-dark-cherry-3.jpg?quality=50&strip=all";
            } else if (lowerName.includes("samsung") || lowerName.includes("galaxy")) {
                dynamicImageUrl = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR0aDP4O0xC96pYzfKBms98cT9z5taTkD3Gxg&s";
            } else if (lowerName.includes("hp") || lowerName.includes("pavilion")) {
                dynamicImageUrl = "https://images-cdn.ubuy.co.id/64ccb2559d908f42222b598a-hp-pavilion-13-3-fhd-intel-core-i3.jpg";
            }
             else {
                dynamicImageUrl = "https://bernardmarr.com/wp-content/uploads/2022/04/The-10-Biggest-Technology-Trends-That-Will-Transform-The-Next-Decade.jpg";
            }

            const imageTemplate = `<img src="${dynamicImageUrl}" alt="${pName}" onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\'img-placeholder\'>IMAGE UNAVAILABLE</div>';">`;

            productCard.innerHTML = `
                <div class="img-container">
                    ${imageTemplate}
                </div>
                <div class="card-details">
                    <div>
                        <h3>${pName}</h3>
                        <div class="description-container">
                            <p class="desc-text" id="desc-${pId}" data-loaded="false"> </p>
                            <button class="toggle-desc-btn" onclick="toggleDescription(${pId}, this)">
                                [ + ] VIEW SPECIFICATIONS
                            </button>
                        </div>
                    </div>
                    <div class="price-row">
                        <div class="price">$${pPrice.toFixed(2)}</div>
                        <button class="add-btn" onclick="AddToCart(${pId}, 1)">ADD TO CART</button>
                    </div>
                </div>
            `;
            outputElement.appendChild(productCard);
        });

    } catch (error) {
        console.error("UI Render Error:", error);
        outputElement.innerHTML = `<div class="system-message" style="color: #ff0077;">CRITICAL CONNECTION FAILURE: API ACCESS DENIED.</div>`;
    }
}

async function toggleDescription(productId, buttonElement) {
    const descField = document.getElementById(`desc-${productId}`);
    const isExpanded = descField.classList.contains('expanded');
    
    if (isExpanded) {
        descField.classList.remove('expanded');
        buttonElement.innerText = "[ + ] VIEW SPECIFICATIONS";
    } else {
        if (descField.getAttribute('data-loaded') !== 'true') {
            descField.innerText = "RETRIEVING SCHEMATICS...";
            
            try {
                const result = await ins(`products/${productId}`, "GET");
                const details = result.value || result;
                
                const detailedDesc = details.description || details.Description;
                
                descField.innerText = detailedDesc || "No documentation provided for this hardware component.";
                descField.setAttribute('data-loaded', 'true');
            } catch (error) {
                descField.innerText = "ERROR LOADING SPECIFICATIONS.";
                console.error("Failed to fetch ProductDetailsDto:", error);
                return; 
            }
        }
        descField.classList.add('expanded');
        buttonElement.innerText = "[ - ] CONCEAL SPECIFICATIONS";
    }
}
async function AddToCart(productId, quantity) {
    try {
        const payload = { productId: productId, quantity: quantity };
        await ins("cart/add-item", "POST", payload); 
        alert("ITEM ADDED TO CART.");
    } catch (error) {
        alert("BUFFER EXCEPTION: " + error.message);
    }
}

async function loadCart() {
    const cartOutput = document.getElementById('cart-output');
    const totalOutput = document.getElementById('cart-total');
    cartOutput.innerHTML = `<div class="system-message">QUERYING USER ACTIVE BUFFER...</div>`;

    try {
        const result = await ins("cart/view", "GET");
        cartOutput.innerHTML = "";

        const cartData = result.value || result.Value || result;
        const items = cartData.items || cartData.Items;
        if (!cartData || !items || items.length === 0) {
            cartOutput.innerHTML = `<div class="system-message">Cart is empty.</div>`;
            totalOutput.innerText = "$0.00";
            return;
        }

        let runTotal = 0;
        items.forEach(item => {
            const price = item.unitPrice || item.UnitPrice || 0;
            const quantity = item.quantity || item.Quantity || 0;
            const pName = item.productName || item.ProductName || "Tech Node";
            const pId = item.productId || item.ProductId;

            const rowTotal = price * quantity;
            runTotal += rowTotal;

            const div = document.createElement('div');
            div.className = "list-item";
            div.innerHTML = `
                <div class="item-info">
                    <h4>${pName}</h4>
                    <p>$${price.toFixed(2)} x ${quantity}</p>
                </div>
                <button class="remove-btn" onclick="removeFromCart(${pId})">REMOVE</button>
            `;
            cartOutput.appendChild(div);
        });

        const displayTotal = cartData.totalCartPrice || cartData.TotalCartPrice || runTotal;
        totalOutput.innerText = `$${displayTotal.toFixed(2)}`;

    } catch (error) {
        console.error("Buffer extraction error details:", error);
        cartOutput.innerHTML = `<div class="system-message" style="color: #ff0077;">ERROR RETRIEVING BUFFER MEMORY.</div>`;
    }
}

async function removeFromCart(productId) {
    try {
        await ins(`cart/items/${productId}`, "DELETE");
        loadCart();
    } catch (error) {
        alert("REMOVE FAILED: " + error.message);
    }
}

async function checkoutCart() {
    const totalOutput = document.getElementById('cart-total');
    const currentTotal = totalOutput ? parseFloat(totalOutput.innerText.replace('$', '')) : 0;

    if (currentTotal === 0 || isNaN(currentTotal)) {
        alert("CHECKOUT DENIED: Your cart is entirely empty.");
        return;
    }
    try {
        await ins("order/checkout", "POST", {});
        alert("TRANSACTION COMPLETED SUCCESSFULLY. GENERATING ORDER.");
        const cartOutput = document.getElementById('cart-output');
        if (cartOutput) cartOutput.innerHTML = `<div class="system-message">Cart is empty.</div>`;
        if (totalOutput) totalOutput.innerText = "$0.00";
        switchView('orders-view');
        loadOrders();
    } catch (error) {
        alert("TRANSACTION DENIED BY NODE: " + error.message);
    }
}

async function loadOrders() {
    const ordersOutput = document.getElementById('orders-output');
    if (!ordersOutput) return;

    ordersOutput.innerHTML = `<div class="system-message">PULLING TRANSACTION HISTORY...</div>`;

    try {
        const result = await ins("order/my-history", "GET");
        ordersOutput.innerHTML = "";

        const orders = result.value || result;

        if (!orders || orders.length === 0) {
            ordersOutput.innerHTML = `<div class="system-message">0 PAST ORDERS.</div>`;
            return;
        }

        orders.sort((a, b) => new Date(b.orderDate || b.OrderDate) - new Date(a.orderDate || a.OrderDate));

        orders.forEach(order => {
            const status = order.status ?? order.Status ?? "PROCESSING";
            const statusColor = status.toUpperCase() === "DELIVERED" ? "#00f3ff" : "#ff0077";
            
            const price = order.totalPrice ?? order.TotalPrice ?? 0;

            const div = document.createElement('div');
            div.className = "list-item";
            div.innerHTML = `
                <div class="item-info">
                    <h4>ORDER ID: #${order.id || order.Id}</h4>
                    <p class="meta-info">TIMESTAMP: ${new Date(order.orderDate || order.OrderDate).toLocaleString()}</p>
                    <button class="admin-btn" style="padding: 2px 8px; font-size: 0.7rem; margin-top: 5px;" onclick="viewOrderDetails(${order.id || order.Id})">VIEW DETAILS</button>
                </div>
                <div style="text-align: right;">
                    <div style="font-size: 1.4rem; color: #00f3ff; font-weight: 700;">$${parseFloat(price).toFixed(2)}</div>
                    <span style="color: ${statusColor}; font-size: 0.9rem; font-weight: bold;">STATUS: ${status.toUpperCase()}</span>
                </div>
            `;
            ordersOutput.appendChild(div);
        });
    } catch (error) {
        ordersOutput.innerHTML = `<div class="system-message" style="color: #ff0077;">ACCESS REFUSED.</div>`;
    }
}

async function loadAdminOrders() {
    const listElement = document.getElementById('admin-orders-list');
    if (!listElement) return;

    listElement.innerHTML = `<div class="system-message">Wait...</div>`;

    try {
        const result = await ins("order", "GET");
        listElement.innerHTML = "";
        
        const orders = result.value || result;
        if (!orders || orders.length === 0) {
            listElement.innerHTML = `<div class="system-message">NO ORDERS IN DATABASE.</div>`;
            return;
        }

        orders.sort((a, b) => new Date(b.orderDate || b.OrderDate) - new Date(a.orderDate || a.OrderDate));

        orders.forEach(order => {
            const oId = order.id ?? order.Id;
            const status = (order.status ?? order.Status ?? "PENDING").toUpperCase();
            const price = order.totalPrice ?? order.TotalPrice ?? 0;
            const isFinalized = status === "DELIVERED" || status === "CANCELLED";

            let actionClusterHtml = "";
            if (isFinalized) {
                actionClusterHtml = `
                    <span style="color: #00f3ff; font-size: 0.8rem; font-weight: bold; border: 1px solid #00f3ff; padding: 2px 8px; background: rgba(0,243,255,0.1);">
                        LOCKED // ${status}
                    </span>`;
            } else {
                actionClusterHtml = `
                    <span style="color: #fff; font-size: 0.8rem; margin-right: 10px;">${status}</span>
                    <button class="edit-action-btn" onclick="updateOrderStatus(${oId}, 'Shipped')">SHIP</button>
                    <button class="edit-action-btn" style="background: rgba(0, 243, 255, 0.2); border-color: #00f3ff; color: #00f3ff;" onclick="updateOrderStatus(${oId}, 'Delivered')">DELIVER</button>
                    <button class="purge-action-btn" onclick="updateOrderStatus(${oId}, 'Cancelled')">CANCEL</button>
                `;
            }

            const row = document.createElement('div');
            row.className = "management-row";
            row.innerHTML = `
                <div class="comp-info">
                    <h4>ORDER #${oId} <span style="font-size: 0.8rem; color: #e2a100; margin-left: 8px;">USER ID: ${order.userId || order.UserId || "?"}</span></h4>
                    <p>Date: ${new Date(order.orderDate || order.OrderDate).toLocaleString()}</p>
                </div>
                <div class="comp-price">$${parseFloat(price).toFixed(2)}</div>
                
                <div class="action-cluster" style="display: flex; gap: 5px; align-items: center;">
                    ${actionClusterHtml}
                </div>
            `;
            listElement.appendChild(row);
        });
    } catch (error) {
        listElement.innerHTML = `<div class="system-message" style="color: #ff0077;">FAILED TO LOAD GLOBAL ORDERS.</div>`;
    }
}

async function updateOrderStatus(orderId, newStatus) {
    try {
        await ins(`order/${orderId}`, "PUT", newStatus);
        alert(`ORDER #${orderId} NEW STATUS:: ${newStatus.toUpperCase()}`);
        loadAdminOrders();
    } catch (error) {
        alert("STATUS UPDATE DENIED: " + error.message);
    }
}

async function viewOrderDetails(orderId) {
    try {
        const result = await ins(`order/${orderId}`, "GET");
        const details = result.value || result;
        
        console.log("DEBUGLOG: ORDER DETAILS PAYLOAD:", details);
        
        const price = details.totalPrice ?? details.TotalPrice ?? 0;
        const status = details.status ?? details.Status ?? "PENDING";

        let itemString = "";
        const items = details.items || details.Items || [];
        items.forEach(item => {
            const productName = item.product?.name || item.Product?.Name || item.productName || item.ProductName || `Product ID ${item.productId}`;
            itemString += `\n- ${productName} (x${item.quantity || item.Quantity})`;
        });

        alert(`--- ORDER #${orderId} SPECS ---\nSTATUS: ${details.status || details.Status}\nTOTAL: $${(details.totalPrice || details.TotalPrice || 0).toFixed(2)}\nITEMS:${itemString}`);
    } catch (error) {
        alert("FAILED TO SHOW ORDER SPECS: " + error.message);
    }
}

async function createCategory(event) {
    event.preventDefault();
    const nameInput = document.getElementById('catName');
    
    try {
        const payload = { name: nameInput.value.trim() };
        await ins("categories/create-category", "POST", payload);
        alert("NEW CATEGORY CREATED SUCCESSFULLY.");
        nameInput.value = "";
    } catch (error) {
        alert("FAILED: " + error.message);
    }
}

async function createProduct(event) {
    event.preventDefault();
    const name = document.getElementById('prodName').value.trim();
    const price = parseFloat(document.getElementById('prodPrice').value);
    const categoryId = parseInt(document.getElementById('prodCatId').value);
    const description = document.getElementById('prodDescription').value.trim();

    try {
        const payload = { 
            name: name, 
            price: price, 
            categoryId: categoryId,
            description: description
        };
        await ins("products/create-product", "POST", payload);
        alert("PRODUCT CREATED SUCCESSFULLY.");
        document.getElementById('productForm').reset();
    } catch (error) {
        alert("ERROR: " + error.message);
    }
}

async function deleteProduct(productId) {
    const confirmPurge = confirm("Are you sure?");
    if (!confirmPurge) return;

    try {
        await ins(`products/${productId}`, "DELETE");
        alert("PRODUCT PURGED SUCCESSFULLY.");
        
        loadAdminProducts(); 
        if (typeof displayProducts === 'function') displayProducts();
    } catch (error) {
        alert("DELETE FAILED: " + error.message);
    }
}

async function submitEditProduct(productId, updatedName, updatedPrice, updatedCategoryId, updatedDesc, updatedImg) {
    try {
        const payload = {
            name: updatedName,
            price: parseFloat(updatedPrice),
            categoryId: parseInt(updatedCategoryId),
            description: updatedDesc,
            imageUrl: updatedImg || null
        };

        await ins(`products/${productId}`, "PUT", payload);
        
        alert("PRODUCT SPECIFICATIONS UPDATED.");
        
        displayProducts(); 
    } catch (error) {
        alert("UPDATE DENIED: " + error.message);
    }
}

document.getElementById('searchBtn').addEventListener('click', () => {
    displayProducts(document.getElementById('searchInput').value.trim());
});

document.getElementById('searchInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        displayProducts(document.getElementById('searchInput').value.trim());
    }
});

async function loginUser(event) {
    event.preventDefault();
    const username = document.getElementById('loginId').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
        const payload = { 
            username: username, 
            email: username, 
            password: password 
        };
        const result = await ins("auth/login", "POST", payload);
        
        const token = result.token || result.value || result.data || result; 
        
        if (token) {
            localStorage.setItem("jwtToken", token);
            alert("LOGGED IN SUCCESSFULLY.");
            document.getElementById('loginForm').reset();
            updateAuthUI();
            switchView('home-view');
        } else {
            console.log("SERVER RESPONSE:", result);
            throw new Error("Server returned a success status, but the JWT token string couldn't be parsed automatically. Check your browser console.");
        }
    } catch (error) {
        alert("SOMETHING FAILED: " + error.message);
    }
}

async function registerUser(event) {
    event.preventDefault();
    const username = document.getElementById('regId').value.trim();
    const password = document.getElementById('regPassword').value;

    try {
        const payload = { username: username, email: username, password: password };
        await ins("auth/register", "POST", payload);
        
        alert("SUCCESS!.");
        document.getElementById('registerForm').reset();
    } catch (error) {
        alert("REGISTRATION FAILED: " + error.message);
    }
}

function logout() {
    localStorage.removeItem("jwtToken");
    alert("LOGGED OUT.");
    updateAuthUI();
    const cartOutput = document.getElementById('cart-output');
    const totalOutput = document.getElementById('cart-total');
    if (cartOutput) cartOutput.innerHTML = `<div class="system-message">Cart is empty.</div>`;
    if (totalOutput) totalOutput.innerText = "$0.00";
    switchView('home-view');
}

async function handleForgotPassword(event) {
    event.preventDefault();
    const email = document.getElementById('forgotEmail').value.trim();
    try {
        await ins(`auth/forgot-password/${encodeURIComponent(email)}`, "POST");
        alert("RECOVERY ROUTE INITIALIZED: Check terminal email queue.");
    } catch (error) {
        alert("RECOVERY FAILED: " + error.message);
    }
}

async function handleResetPassword(event) {
    event.preventDefault();
    const payload = {
        token: document.getElementById('resetToken').value.trim(),
        newPassword: document.getElementById('resetNewPassword').value
    };
    try {
        await ins("auth/reset-password", "PUT", payload);
        alert("PASSWORD RESTORED. Please log in.");
        document.getElementById('resetPasswordForm').reset();
    } catch (error) {
        alert("RESET FAILED: " + error.message);
    }
}

async function handleUpdateProfile(event) {
    event.preventDefault();
    const payload = {
        username: document.getElementById('updateUsername').value.trim(),
        email: document.getElementById('updateEmail').value.trim(),
        password: document.getElementById('updatePassword').value || null
    };
    try {
        await ins("users/update", "PUT", payload);
        alert("PROFILE UPDATED SUCCESSFULLY.");
        document.getElementById('updateProfileForm').reset();
    } catch (error) {
        alert("UPDATE FAILED: " + error.message); 
    }
}

async function handleDeleteAccount() {
    if (!confirm("Are you entirely certain you wish to purge this account?")) return;
    try {
        await ins("users/delete", "DELETE");
        alert("ACCOUNT PURGED.");
        logout(); 
    } catch (error) {
        alert("PURGE FAILED: " + error.message);
    }
}

function updateAuthUI() {
    const token = localStorage.getItem("jwtToken");
    if (token) {
        document.getElementById('nav-auth').classList.add('hidden');
        document.getElementById('nav-logout').classList.remove('hidden');
    } else {
        document.getElementById('nav-auth').classList.remove('hidden');
        document.getElementById('nav-logout').classList.add('hidden');
    }
}

async function loadAdminProducts() {
    const listElement = document.getElementById('admin-products-list');
    if (!listElement) return;

    listElement.innerHTML = `<div class="system-message">Wait...</div>`;

    try {
        const result = await ins("products/show-products");
        listElement.innerHTML = "";
        
        globalProductsCache = result.value || result;
        console.log("DEBUGLOG: First product payload structure:", globalProductsCache[0]);
        if (!globalProductsCache || globalProductsCache.length === 0) {
            listElement.innerHTML = `<div class="system-message">STOCK IS EMPTY.</div>`;
            return;
        }

        globalProductsCache.sort((a, b) => {
            const catA = a.categoryName ?? a.CategoryName ?? "";
            const catB = b.categoryName ?? b.CategoryName ?? "";
            return catA.localeCompare(catB);
        });

        globalProductsCache.forEach(product => {
            const pId = product.id ?? product.Id ?? product.productId ?? product.ProductId;
            const pName = product.name ?? product.Name ?? "Unknown Item";
            const pPrice = product.price ?? product.Price ?? 0;
            const pDesc = product.description ?? product.Description ?? "Edit to see description.";
            const pCatName = product.categoryName ?? product.CategoryName ?? "Missing";

            const row = document.createElement('div');
            row.className = "management-row";
            row.innerHTML = `
                <div class="comp-info">
                    <h4>${pName} <span style="font-size: 0.8rem; color: #00f3ff; background: rgba(0, 243, 255, 0.1); padding: 2px 6px; border: 1px solid rgba(0, 243, 255, 0.3); margin-left: 8px;">CAT: ${pCatName}</span></h4>
                    <p>${pDesc}</p>
                </div>
                <div class="comp-price">$${pPrice.toFixed(2)}</div>
                <div class="action-cluster">
                    <button class="edit-action-btn" onclick="openEditModal(${pId})">EDIT</button>
                    <button class="purge-action-btn" onclick="deleteProduct(${pId})">DELETE</button>
                </div>
            `;
            listElement.appendChild(row);
        });
    } catch (error) {
        listElement.innerHTML = `<div class="system-message" style="color: #ff0077;">FAILED TO LOAD ADMIN PRODUCTS DIRECTORY.</div>`;
    }
}

async function loadAdminCategories() {
    const listElement = document.getElementById('admin-categories-list');
    if (!listElement) return;

    listElement.innerHTML = `<div class="system-message">...</div>`;

    try {
        const result = await ins("categories/view-categories");
        listElement.innerHTML = "";
        
        globalCategoriesCache = result.value || result;

        if (!globalCategoriesCache || globalCategoriesCache.length === 0) {
            listElement.innerHTML = `<div class="system-message">[ EMPTY MAP ]</div>`;
            return;
        }

        globalCategoriesCache.forEach(cat => {
            const cId = cat.id ?? cat.Id;
            const cName = cat.name ?? cat.Name ?? "Unnamed Node";

            const row = document.createElement('div');
            row.className = "management-row";
            row.style.borderLeftColor = "#ff0077";
            row.innerHTML = `
                <div class="comp-info">
                    <h4 style="color: #fff;"><span style="color: #ff0077; font-weight: bold;">[ID: ${cId}]</span> ${cName}</h4>
                </div>
                <div class="action-cluster">
                    <button class="edit-action-btn" style="border-color: #00f3ff; color: #00f3ff;" onclick="openEditCategoryModal(${cId})">EDIT</button>
                    <button class="purge-action-btn" onclick="deleteCategory(${cId})">DEL</button>
                </div>
            `;
            listElement.appendChild(row);
        });
    } catch (error) {
        listElement.innerHTML = `<div class="system-message" style="color: #ff0077;">ERR MAP.</div>`;
    }
}

async function createCategory(event) {
    event.preventDefault();
    const nameInput = document.getElementById('catName');
    const payload = { name: nameInput.value.trim() };

    try {
        await ins("categories/create-category", "POST", payload);
        alert("NEW NODE REGISTERED SUCCESSFULLY.");
        nameInput.value = "";
        
        loadAdminCategories();
    } catch (error) {
        alert("CREATION DENIED: " + error.message);
    }
}

async function openEditCategoryModal(categoryId) {
    document.getElementById('edit-category-modal').classList.remove('hidden');
    document.getElementById('edit-cat-name').value = "FETCHING SECURE ATTRIBUTES...";

    try {
        const result = await ins(`categories/${categoryId}`, "GET");
        const catDetails = result.value || result;

        if (!catDetails) throw new Error("Category payload returned null.");

        document.getElementById('edit-cat-id').value = categoryId;
        document.getElementById('edit-cat-name').value = catDetails.name ?? catDetails.Name ?? "";
    } catch (error) {
        const fallback = globalCategoriesCache.find(c => (c.id ?? c.Id) === categoryId);
        if (fallback) {
            document.getElementById('edit-cat-id').value = categoryId;
            document.getElementById('edit-cat-name').value = fallback.name ?? fallback.Name ?? "";
        } else {
            alert("CRITICAL ROUTE FAILURE.");
            closeCategoryModal();
        }
    }
}

function closeCategoryModal() {
    document.getElementById('edit-category-modal').classList.add('hidden');
    document.getElementById('editCategoryForm').reset();
}

async function handleCategoryEditFormSubmit(event) {
    event.preventDefault();
    const id = document.getElementById('edit-cat-id').value;
    const name = document.getElementById('edit-cat-name').value.trim();

    try {
        await ins(`categories/${id}`, "PUT", { name: name });
        alert("NODE SYSTEM ATTRIBUTES UPDATED.");
        closeCategoryModal();
        
        loadAdminCategories(); 
        loadAdminProducts();
    } catch (error) {
        alert("RE-WRITE DENIED: " + error.message);
    }
}

async function deleteCategory(id) {
    if (!confirm(`CAUTION: PURGE CATEGORY NODE #${id}? THIS COULD ORPHAN LINKED PRODUCTS.`)) return;

    try {
        await ins(`categories/${id}`, "DELETE");
        alert("NODE REMOVED FROM REGISTER.");
        loadAdminCategories();
        loadAdminProducts();
    } catch (error) {
        alert("PURGE DENIED: " + error.message);
    }
}

async function openEditModal(productId) {
    document.getElementById('edit-modal').classList.remove('hidden');
    document.getElementById('edit-prod-desc').value = "QUERYING SECURE NODE FOR SPECIFICATIONS...";

    try {
        const result = await ins(`products/${productId}`, "GET");
        const productDetails = result.value || result;

        if (!productDetails) throw new Error("Component not found.");

        document.getElementById('edit-prod-id').value = productId;
        document.getElementById('edit-prod-name').value = productDetails.name ?? productDetails.Name ?? "";
        document.getElementById('edit-prod-price').value = productDetails.price ?? productDetails.Price ?? 0;
        document.getElementById('edit-prod-cat').value = productDetails.categoryId ?? productDetails.CategoryId ?? 1;
        document.getElementById('edit-prod-img').value = productDetails.imageUrl ?? productDetails.ImageUrl ?? "";
        
        document.getElementById('edit-prod-desc').value = productDetails.description ?? productDetails.Description ?? "";
        
    } catch (error) {
        alert("CRITICAL ERROR: Failed to query full node details.");
        closeEditModal();
    }
}

function closeEditModal() {
    document.getElementById('edit-modal').classList.add('hidden');
    document.getElementById('editProductForm').reset();
}

async function handleEditFormSubmit(event) {
    event.preventDefault();

    const id = document.getElementById('edit-prod-id').value;
    const name = document.getElementById('edit-prod-name').value.trim();
    const price = document.getElementById('edit-prod-price').value;
    const categoryId = document.getElementById('edit-prod-cat').value;
    const imgUrl = document.getElementById('edit-prod-img').value.trim();
    const desc = document.getElementById('edit-prod-desc').value.trim();

    try {
        await submitEditProduct(id, name, price, categoryId, desc, imgUrl);
        closeEditModal();
        
        loadAdminProducts(); 
        if (typeof displayProducts === 'function') displayProducts(); 
    } catch (error) {
        console.error("Edit failure:", error);
    }
}

let globalProductsCache = [];
let globalCategoriesCache = [];

updateAuthUI();

displayProducts();