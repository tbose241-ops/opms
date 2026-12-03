(function (global) {
  const STORAGE_KEY = 'opms_standalone_db_v1';
  const AUTH_KEY = 'opms_auth_session_v1';

  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const todayISO = () => new Date().toISOString().slice(0, 10);

  function seedStandaloneDb() {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) return JSON.parse(existing);

    const db = {
      nextIds: { users: 5, medicines: 11, batches: 15, prescriptions: 1, orders: 1 },
      users: [
        { id: 1, name: 'Tanay Bose (Customer)', email: 'customer@opms.in', phone: '9830011223', password: 'Demo@123', address: 'Salt Lake Sector V, Kolkata - 700091', role: 'customer' },
        { id: 2, name: 'Dr. Ananya Sen (Pharmacist)', email: 'pharmacist@opms.in', phone: '9830022334', password: 'Demo@123', address: 'OPMS Central Dispensary, Kolkata', role: 'pharmacist' },
        { id: 3, name: 'Rajesh Kumar (Admin)', email: 'admin@opms.in', phone: '9830033445', password: 'Demo@123', address: 'OPMS HQ, Techno Main Salt Lake', role: 'admin' },
        { id: 4, name: 'Suman Das (Delivery)', email: 'delivery@opms.in', phone: '9830044556', password: 'Demo@123', address: 'Kolkata Zone-B Hub', role: 'delivery' }
      ],
      medicines: [
        { id: 1, code: 'MED-101', name: 'Dolo 650mg Tablet', salt_composition: 'Paracetamol (650mg)', category: 'Analgesic & Antipyretic', manufacturer: 'Micro Labs Ltd', price: 32.5, rx_required: false, schedule_type: 'OTC', description: 'Effective relief from fever, headache, and mild body pain.' },
        { id: 2, code: 'MED-102', name: 'Augmentin 625 Duo Tablet', salt_composition: 'Amoxicillin (500mg) + Clavulanic Acid (125mg)', category: 'Antibiotic', manufacturer: 'GlaxoSmithKline', price: 223.0, rx_required: true, schedule_type: 'Schedule H', description: 'Broad-spectrum antibiotic for bacterial infections.' },
        { id: 3, code: 'MED-103', name: 'Pan-D Capsule PR', salt_composition: 'Pantoprazole (40mg) + Domperidone (30mg)', category: 'Gastrointestinal', manufacturer: 'Alkem Laboratories', price: 199.0, rx_required: true, schedule_type: 'Schedule H', description: 'Used for acidity, GERD, and heartburn relief.' },
        { id: 4, code: 'MED-104', name: 'Azithral 500 Tablet', salt_composition: 'Azithromycin (500mg)', category: 'Antibiotic', manufacturer: 'Alembic Pharmaceuticals', price: 118.6, rx_required: true, schedule_type: 'Schedule H1', description: 'Macrolide antibiotic for respiratory infections.' },
        { id: 5, code: 'MED-105', name: 'Crocin Advance 500mg', salt_composition: 'Paracetamol (500mg)', category: 'Analgesic & Antipyretic', manufacturer: 'Haleon (GSK)', price: 20.0, rx_required: false, schedule_type: 'OTC', description: 'Fast-release paracetamol tablets.' },
        { id: 6, code: 'MED-106', name: 'Cetirizine 10mg (Okacet)', salt_composition: 'Cetirizine Hydrochloride (10mg)', category: 'Antihistamine', manufacturer: 'Cipla Ltd', price: 19.5, rx_required: false, schedule_type: 'OTC', description: 'Relief for seasonal allergies and sneezing.' },
        { id: 7, code: 'MED-107', name: 'Glycomet-GP 1 Tablet', salt_composition: 'Glimepiride (1mg) + Metformin (500mg)', category: 'Antidiabetic', manufacturer: 'USV Pvt Ltd', price: 142.0, rx_required: true, schedule_type: 'Schedule H', description: 'Combination therapy for Type 2 Diabetes.' },
        { id: 8, code: 'MED-108', name: 'Digene Antacid Gel Mint', salt_composition: 'Magnesium Hydroxide + Simethicone', category: 'Gastrointestinal', manufacturer: 'Abbott India', price: 135.0, rx_required: false, schedule_type: 'OTC', description: 'Sugar-free antacid syrup for quick relief.' },
        { id: 9, code: 'MED-109', name: 'Telma 40 Tablet', salt_composition: 'Telmisartan (40mg)', category: 'Cardiovascular', manufacturer: 'Glenmark Pharmaceuticals', price: 228.0, rx_required: true, schedule_type: 'Schedule H', description: 'Hypertension control tablet.' },
        { id: 10, code: 'MED-110', name: 'Electral ORS Powder', salt_composition: 'Sodium Chloride + Potassium Chloride + Dextrose', category: 'Hydration & Electrolytes', manufacturer: 'FDC Ltd', price: 21.8, rx_required: false, schedule_type: 'OTC', description: 'WHO-formula oral rehydration salts.' }
      ],
      batches: [
        { id: 1, medicine_id: 1, batch_number: 'DL-2601', quantity: 45, expiry_date: '2027-06-30' },
        { id: 2, medicine_id: 1, batch_number: 'DL-2602', quantity: 80, expiry_date: '2028-01-31' },
        { id: 3, medicine_id: 2, batch_number: 'AG-2604', quantity: 28, expiry_date: '2027-04-15' },
        { id: 4, medicine_id: 2, batch_number: 'AG-2609', quantity: 40, expiry_date: '2027-11-30' },
        { id: 5, medicine_id: 3, batch_number: 'PD-2602', quantity: 35, expiry_date: '2027-08-20' },
        { id: 6, medicine_id: 4, batch_number: 'AZ-2601', quantity: 12, expiry_date: '2027-03-31' },
        { id: 7, medicine_id: 4, batch_number: 'AZ-2605', quantity: 30, expiry_date: '2027-10-31' },
        { id: 8, medicine_id: 5, batch_number: 'CR-2603', quantity: 110, expiry_date: '2028-02-28' },
        { id: 9, medicine_id: 6, batch_number: 'OK-2607', quantity: 65, expiry_date: '2027-09-30' },
        { id: 10, medicine_id: 7, batch_number: 'GL-2602', quantity: 18, expiry_date: '2027-05-15' },
        { id: 11, medicine_id: 7, batch_number: 'GL-2608', quantity: 42, expiry_date: '2028-03-31' },
        { id: 12, medicine_id: 8, batch_number: 'DG-2601', quantity: 9, expiry_date: '2027-02-28' },
        { id: 13, medicine_id: 9, batch_number: 'TL-2604', quantity: 50, expiry_date: '2027-12-31' },
        { id: 14, medicine_id: 10, batch_number: 'EL-2610', quantity: 140, expiry_date: '2028-05-31' }
      ],
      prescriptions: [],
      orders: []
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return db;
  }

  function saveDb(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function setSession(session) {
    if (session) localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    else localStorage.removeItem(AUTH_KEY);
  }

  let useBackend = false;

  async function detectBackend() {
    if (window.location.protocol === 'file:') {
      useBackend = false;
      return false;
    }
    try {
      const res = await fetch('/api/medicines', { method: 'GET' });
      useBackend = res.ok;
      return useBackend;
    } catch {
      useBackend = false;
      return false;
    }
  }

  async function apiFetch(url, options = {}) {
    const session = getSession();
    const headers = { ...(options.headers || {}) };
    if (session && session.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });
  }

  const OpmsApi = {
    detectBackend,
    isBackendMode: () => useBackend,
    getSession,
    setSession,

    async login(email, password) {
      if (useBackend) {
        const data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });
        setSession({ token: data.token, user: data.user });
        return data;
      }
      const db = seedStandaloneDb();
      const user = db.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
      );
      if (!user) throw new Error('Invalid email or password.');
      const safeUser = { id: user.id, name: user.name, email: user.email, phone: user.phone, address: user.address, role: user.role };
      const session = { token: `local-${user.id}`, user: safeUser };
      setSession(session);
      return session;
    },

    async register(payload) {
      if (useBackend) {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setSession({ token: data.token, user: data.user });
        return data;
      }
      const db = seedStandaloneDb();
      const dup = db.users.find(
        (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase() || u.phone === payload.phone.trim()
      );
      if (dup) throw new Error('An account with this email or phone already exists.');
      const newUser = {
        id: db.nextIds.users++,
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        phone: payload.phone.trim(),
        password: payload.password,
        address: payload.address.trim(),
        role: 'customer'
      };
      db.users.push(newUser);
      saveDb(db);
      const safeUser = { id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone, address: newUser.address, role: 'customer' };
      const session = { token: `local-${newUser.id}`, user: safeUser };
      setSession(session);
      return session;
    },

    async logout() {
      if (useBackend && getSession()) {
        await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      }
      setSession(null);
    },

    async getMedicines(q = '', category = 'All') {
      if (useBackend) {
        const params = new URLSearchParams({ q, category });
        return apiFetch(`/api/medicines?${params.toString()}`);
      }
      const db = seedStandaloneDb();
      const today = todayISO();
      const query = q.trim().toLowerCase();
      const meds = db.medicines
        .map((m) => {
          const validBatches = db.batches
            .filter((b) => b.medicine_id === m.id && b.quantity > 0 && b.expiry_date >= today)
            .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
          const available_quantity = validBatches.reduce((s, b) => s + b.quantity, 0);
          return {
            ...m,
            available_quantity,
            earliest_expiry: validBatches[0] ? validBatches[0].expiry_date : null,
            batches: validBatches
          };
        })
        .filter((m) => {
          const matchQ =
            !query ||
            m.name.toLowerCase().includes(query) ||
            m.salt_composition.toLowerCase().includes(query) ||
            m.category.toLowerCase().includes(query) ||
            m.code.toLowerCase().includes(query);
          const matchCat = !category || category === 'All' || m.category === category;
          return matchQ && matchCat;
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      return { medicines: meds };
    },

    async addMedicine(payload) {
      if (useBackend) {
        return apiFetch('/api/medicines', { method: 'POST', body: JSON.stringify(payload) });
      }
      const db = seedStandaloneDb();
      if (Number(payload.price) < 0) throw new Error('Medicine price cannot be negative.');
      if (payload.expiry_date <= todayISO()) throw new Error('Expiry date must be in the future.');
      const medId = db.nextIds.medicines++;
      db.medicines.push({
        id: medId,
        code: payload.code.trim().toUpperCase(),
        name: payload.name.trim(),
        salt_composition: payload.salt_composition.trim(),
        category: payload.category.trim(),
        manufacturer: payload.manufacturer.trim(),
        price: round2(payload.price),
        rx_required: Boolean(Number(payload.rx_required)),
        schedule_type: Number(payload.rx_required) ? 'Schedule H' : 'OTC',
        description: ''
      });
      db.batches.push({
        id: db.nextIds.batches++,
        medicine_id: medId,
        batch_number: payload.batch_number.trim(),
        quantity: Number(payload.quantity),
        expiry_date: payload.expiry_date
      });
      saveDb(db);
      return { message: 'Medicine added successfully.' };
    },

    async deleteMedicine(id) {
      if (useBackend) {
        return apiFetch(`/api/medicines/${id}`, { method: 'DELETE' });
      }
      const db = seedStandaloneDb();
      db.medicines = db.medicines.filter((m) => m.id !== id);
      db.batches = db.batches.filter((b) => b.medicine_id !== id);
      saveDb(db);
      return { message: 'Medicine removed.' };
    },

    async uploadPrescription(file) {
      const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
      if (!allowed.includes(file.type)) {
        throw new Error('Only JPG, PNG, and PDF files are allowed.');
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Prescription file must not exceed 5 MB.');
      }
      if (useBackend) {
        const fd = new FormData();
        fd.append('prescription', file);
        return apiFetch('/api/prescriptions', { method: 'POST', body: fd });
      }
      const session = getSession();
      if (!session) throw new Error('Please login first.');
      const dataUrl = await readFileAsDataUrl(file);
      const db = seedStandaloneDb();
      const rx = {
        id: db.nextIds.prescriptions++,
        user_id: session.user.id,
        patient_name: session.user.name,
        patient_email: session.user.email,
        original_name: file.name,
        mime_type: file.type,
        file_size: file.size,
        data_url: dataUrl,
        status: 'Pending',
        review_notes: '',
        uploaded_at: new Date().toISOString()
      };
      db.prescriptions.unshift(rx);
      saveDb(db);
      return { message: 'Prescription uploaded.', prescription: rx };
    },

    async getPrescriptions() {
      if (useBackend) {
        return apiFetch('/api/prescriptions');
      }
      const session = getSession();
      if (!session) throw new Error('Authentication required.');
      const db = seedStandaloneDb();
      const list = ['pharmacist', 'admin'].includes(session.user.role)
        ? db.prescriptions
        : db.prescriptions.filter((p) => p.user_id === session.user.id);
      return { prescriptions: list };
    },

    async verifyPrescription(id, status, notes = '') {
      if (useBackend) {
        return apiFetch(`/api/prescriptions/${id}/verify`, {
          method: 'PATCH',
          body: JSON.stringify({ status, notes })
        });
      }
      const db = seedStandaloneDb();
      const rx = db.prescriptions.find((p) => p.id === id);
      if (!rx) throw new Error('Prescription not found.');
      rx.status = status;
      rx.review_notes = notes;
      rx.reviewed_at = new Date().toISOString();

      for (const ord of db.orders) {
        if (ord.prescription_id === id && ord.order_status === 'Placed') {
          if (status === 'Approved') {
            ord.order_status = 'Verified';
            ord.prescription_status = 'Approved';
          } else {
            ord.order_status = 'Rejected';
            ord.prescription_status = 'Rejected';
            for (const item of ord.items) {
              const batch = db.batches.find((b) => b.id === item.batch_id);
              if (batch) batch.quantity += item.quantity;
            }
          }
        }
      }
      saveDb(db);
      return { message: `Prescription ${status.toLowerCase()}.` };
    },

    async placeOrder(payload) {
      if (useBackend) {
        return apiFetch('/api/orders', { method: 'POST', body: JSON.stringify(payload) });
      }
      const session = getSession();
      if (!session) throw new Error('Please login to place an order.');
      if (payload.payment_method === 'ONLINE' && payload.simulate_payment_fail) {
        throw new Error('Online payment failed at gateway. Please retry or select COD.');
      }

      const db = seedStandaloneDb();
      const today = todayISO();
      let requiresRx = false;
      let subtotal = 0;
      const allocatedItems = [];

      for (const reqItem of payload.items) {
        const med = db.medicines.find((m) => m.id === reqItem.medicine_id);
        if (!med) throw new Error('Medicine not found.');
        if (med.rx_required) requiresRx = true;

        const batches = db.batches
          .filter((b) => b.medicine_id === med.id && b.quantity > 0 && b.expiry_date >= today)
          .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
        const avail = batches.reduce((s, b) => s + b.quantity, 0);
        if (avail < reqItem.quantity) {
          throw new Error(`Insufficient stock for ${med.name}. Available: ${avail}`);
        }

        let rem = reqItem.quantity;
        for (const b of batches) {
          if (rem <= 0) break;
          const take = Math.min(b.quantity, rem);
          b.quantity -= take;
          const lineSub = round2(med.price * take);
          subtotal = round2(subtotal + lineSub);
          allocatedItems.push({
            medicine_id: med.id,
            batch_id: b.id,
            medicine_name: med.name,
            quantity: take,
            unit_price: med.price,
            subtotal: lineSub
          });
          rem -= take;
        }
      }

      let rxStatus = null;
      if (requiresRx) {
        const rx = db.prescriptions.find((p) => p.id === payload.prescription_id && p.user_id === session.user.id);
        if (!rx) throw new Error('Please upload a valid prescription for Rx medicines.');
        rxStatus = rx.status;
      }

      const gstAmount = round2(subtotal * 0.05);
      const totalAmount = round2(subtotal + gstAmount);
      const order = {
        id: db.nextIds.orders++,
        order_code: `OPMS-${Date.now().toString().slice(-6)}`,
        user_id: session.user.id,
        customer_name: session.user.name,
        customer_phone: session.user.phone,
        delivery_address: payload.delivery_address.trim(),
        prescription_id: payload.prescription_id || null,
        prescription_status: rxStatus,
        subtotal,
        gst_amount: gstAmount,
        total_amount: totalAmount,
        payment_method: payload.payment_method,
        payment_status: payload.payment_method === 'ONLINE' ? 'Paid' : 'Pending COD',
        transaction_id: payload.payment_method === 'ONLINE' ? `TXN-${Math.random().toString(36).slice(2, 10).toUpperCase()}` : null,
        order_status: requiresRx ? (rxStatus === 'Approved' ? 'Verified' : 'Placed') : 'Verified',
        tracking_id: `TRK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        items: allocatedItems,
        created_at: new Date().toISOString()
      };
      db.orders.unshift(order);
      saveDb(db);
      return { message: 'Order placed successfully.', order };
    },

    async getOrders() {
      if (useBackend) {
        return apiFetch('/api/orders');
      }
      const session = getSession();
      if (!session) return { orders: [] };
      const db = seedStandaloneDb();
      const orders = ['admin', 'pharmacist', 'delivery'].includes(session.user.role)
        ? db.orders
        : db.orders.filter((o) => o.user_id === session.user.id);
      return { orders };
    },

    async trackOrder(identifier) {
      if (useBackend) {
        return apiFetch(`/api/orders/track/${encodeURIComponent(identifier)}`);
      }
      const db = seedStandaloneDb();
      const key = identifier.trim().toUpperCase();
      const order = db.orders.find((o) => o.order_code.toUpperCase() === key || o.tracking_id.toUpperCase() === key);
      if (!order) throw new Error('Invalid Order ID or Tracking ID.');
      return { order };
    },

    async updateOrderStatus(id, order_status) {
      if (useBackend) {
        return apiFetch(`/api/orders/${id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ order_status })
        });
      }
      const db = seedStandaloneDb();
      const ord = db.orders.find((o) => o.id === id);
      if (!ord) throw new Error('Order not found.');
      if (ord.prescription_id && ord.prescription_status !== 'Approved' && ['Verified', 'Packed', 'Out for Delivery', 'Delivered'].includes(order_status)) {
        throw new Error('Cannot dispatch Rx order: Prescription must be Approved by a pharmacist first.');
      }
      ord.order_status = order_status;
      if (order_status === 'Delivered' && ord.payment_method === 'COD') {
        ord.payment_status = 'Paid';
      }
      saveDb(db);
      return { message: `Order updated to ${order_status}.` };
    },

    async getAdminDashboard() {
      if (useBackend) {
        return apiFetch('/api/admin/dashboard');
      }
      const db = seedStandaloneDb();
      const today = todayISO();
      const in90Days = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
      const lowStock = db.medicines
        .map((m) => ({
          id: m.id,
          code: m.code,
          name: m.name,
          total_stock: db.batches
            .filter((b) => b.medicine_id === m.id && b.expiry_date >= today)
            .reduce((s, b) => s + b.quantity, 0)
        }))
        .filter((m) => m.total_stock <= 15);
      const expiringSoon = db.batches
        .filter((b) => b.quantity > 0 && b.expiry_date <= in90Days)
        .map((b) => {
          const med = db.medicines.find((m) => m.id === b.medicine_id);
          return { name: med ? med.name : '', code: med ? med.code : '', ...b };
        });
      const total_orders = db.orders.length;
      const total_revenue = round2(
        db.orders.filter((o) => o.order_status !== 'Rejected').reduce((s, o) => s + o.total_amount, 0)
      );
      return { lowStock, expiringSoon, sales: { total_orders, total_revenue } };
    }
  };

  global.OpmsApi = OpmsApi;
})(window);
