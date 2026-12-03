const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'opms.sqlite');

function openDatabase() {
  const wrapper = {
    sqlDb: null,
    inTransaction: false,
    ready: null
  };

  wrapper.ready = (async () => {
    const SQL = await initSqlJs();
    if (fs.existsSync(DB_PATH)) {
      const buffer = fs.readFileSync(DB_PATH);
      wrapper.sqlDb = new SQL.Database(buffer);
    } else {
      wrapper.sqlDb = new SQL.Database();
    }
    return wrapper.sqlDb;
  })();

  return wrapper;
}

function persist(wrapper) {
  if (!wrapper.sqlDb || wrapper.inTransaction) return;
  const data = wrapper.sqlDb.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

async function run(wrapper, sql, params = []) {
  const db = await wrapper.ready;
  const upper = sql.trim().toUpperCase();

  if (upper.startsWith('BEGIN')) {
    wrapper.inTransaction = true;
    db.run('BEGIN TRANSACTION');
    return { lastID: 0, changes: 0 };
  }
  if (upper === 'COMMIT') {
    db.run('COMMIT');
    wrapper.inTransaction = false;
    persist(wrapper);
    return { lastID: 0, changes: 0 };
  }
  if (upper === 'ROLLBACK') {
    try {
      db.run('ROLLBACK');
    } catch {
      // ignore if no active transaction
    }
    wrapper.inTransaction = false;
    return { lastID: 0, changes: 0 };
  }

  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();

  const changes = db.getRowsModified();
  let lastID = 0;
  if (upper.startsWith('INSERT')) {
    const res = db.exec('SELECT last_insert_rowid() AS id');
    lastID = res[0] && res[0].values[0] ? res[0].values[0][0] : 0;
  }

  persist(wrapper);
  return { lastID, changes };
}

async function get(wrapper, sql, params = []) {
  const db = await wrapper.ready;
  const stmt = db.prepare(sql);
  stmt.bind(params);
  let row;
  if (stmt.step()) {
    row = stmt.getAsObject();
  }
  stmt.free();
  return row;
}

async function all(wrapper, sql, params = []) {
  const db = await wrapper.ready;
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

async function initDatabase(wrapper) {
  await run(wrapper, 'PRAGMA foreign_keys = ON');

  await run(
    wrapper,
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      address TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','pharmacist','admin','delivery')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );

  await run(
    wrapper,
    `CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      salt_composition TEXT NOT NULL,
      category TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      price REAL NOT NULL CHECK(price >= 0),
      rx_required INTEGER NOT NULL DEFAULT 0 CHECK(rx_required IN (0,1)),
      schedule_type TEXT NOT NULL DEFAULT 'OTC',
      description TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );

  await run(
    wrapper,
    `CREATE TABLE IF NOT EXISTS medicine_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medicine_id INTEGER NOT NULL,
      batch_number TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity >= 0),
      expiry_date TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
    )`
  );

  await run(
    wrapper,
    `CREATE TABLE IF NOT EXISTS prescriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Rejected')),
      reviewer_id INTEGER,
      review_notes TEXT DEFAULT '',
      reviewed_at DATETIME,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (reviewer_id) REFERENCES users(id)
    )`
  );

  await run(
    wrapper,
    `CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      delivery_address TEXT NOT NULL,
      prescription_id INTEGER,
      subtotal REAL NOT NULL,
      gst_amount REAL NOT NULL,
      total_amount REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('ONLINE','COD')),
      payment_status TEXT NOT NULL CHECK(payment_status IN ('Paid','Pending COD','Failed')),
      transaction_id TEXT,
      order_status TEXT NOT NULL DEFAULT 'Placed' CHECK(order_status IN ('Placed','Verified','Packed','Out for Delivery','Delivered','Rejected')),
      tracking_id TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (prescription_id) REFERENCES prescriptions(id)
    )`
  );

  await run(
    wrapper,
    `CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      batch_id INTEGER,
      medicine_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      unit_price REAL NOT NULL,
      subtotal REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id),
      FOREIGN KEY (batch_id) REFERENCES medicine_batches(id)
    )`
  );

  const userCount = await get(wrapper, 'SELECT COUNT(*) AS count FROM users');
  if (userCount.count === 0) {
    const hash = await bcrypt.hash('Demo@123', 10);
    const seedUsers = [
      ['Tanay Bose (Customer)', 'customer@opms.in', '9830011223', hash, 'Salt Lake Sector V, Kolkata - 700091', 'customer'],
      ['Dr. Ananya Sen (Pharmacist)', 'pharmacist@opms.in', '9830022334', hash, 'OPMS Central Dispensary, Kolkata', 'pharmacist'],
      ['Rajesh Kumar (Admin)', 'admin@opms.in', '9830033445', hash, 'OPMS HQ, Techno Main Salt Lake', 'admin'],
      ['Suman Das (Delivery)', 'delivery@opms.in', '9830044556', hash, 'Kolkata Zone-B Hub', 'delivery']
    ];
    for (const u of seedUsers) {
      await run(
        wrapper,
        'INSERT INTO users (name, email, phone, password_hash, address, role) VALUES (?, ?, ?, ?, ?, ?)',
        u
      );
    }
  }

  const medCount = await get(wrapper, 'SELECT COUNT(*) AS count FROM medicines');
  if (medCount.count === 0) {
    const seedMedicines = [
      ['MED-101', 'Dolo 650mg Tablet', 'Paracetamol (650mg)', 'Analgesic & Antipyretic', 'Micro Labs Ltd', 32.5, 0, 'OTC', 'Effective relief from fever, headache, and mild body pain.', [
        ['DL-2601', 45, '2027-06-30'],
        ['DL-2602', 80, '2028-01-31']
      ]],
      ['MED-102', 'Augmentin 625 Duo Tablet', 'Amoxicillin (500mg) + Clavulanic Acid (125mg)', 'Antibiotic', 'GlaxoSmithKline', 223.0, 1, 'Schedule H', 'Broad-spectrum antibiotic for bacterial infections. Valid Rx mandatory.', [
        ['AG-2604', 28, '2027-04-15'],
        ['AG-2609', 40, '2027-11-30']
      ]],
      ['MED-103', 'Pan-D Capsule PR', 'Pantoprazole (40mg) + Domperidone (30mg)', 'Gastrointestinal', 'Alkem Laboratories', 199.0, 1, 'Schedule H', 'Used for acidity, GERD, and heartburn relief.', [
        ['PD-2602', 35, '2027-08-20']
      ]],
      ['MED-104', 'Azithral 500 Tablet', 'Azithromycin (500mg)', 'Antibiotic', 'Alembic Pharmaceuticals', 118.6, 1, 'Schedule H1', 'Macrolide antibiotic for respiratory and throat infections.', [
        ['AZ-2601', 12, '2027-03-31'],
        ['AZ-2605', 30, '2027-10-31']
      ]],
      ['MED-105', 'Crocin Advance 500mg', 'Paracetamol (500mg)', 'Analgesic & Antipyretic', 'Haleon (GSK)', 20.0, 0, 'OTC', 'Fast-release paracetamol tablets for mild fever and pain.', [
        ['CR-2603', 110, '2028-02-28']
      ]],
      ['MED-106', 'Cetirizine 10mg (Okacet)', 'Cetirizine Hydrochloride (10mg)', 'Antihistamine', 'Cipla Ltd', 19.5, 0, 'OTC', 'Non-drowsy relief for seasonal allergies, sneezing, and itching.', [
        ['OK-2607', 65, '2027-09-30']
      ]],
      ['MED-107', 'Glycomet-GP 1 Tablet', 'Glimepiride (1mg) + Metformin (500mg)', 'Antidiabetic', 'USV Pvt Ltd', 142.0, 1, 'Schedule H', 'Combination therapy for Type 2 Diabetes Mellitus management.', [
        ['GL-2602', 18, '2027-05-15'],
        ['GL-2608', 42, '2028-03-31']
      ]],
      ['MED-108', 'Digene Antacid Gel Mint', 'Magnesium Hydroxide + Simethicone', 'Gastrointestinal', 'Abbott India', 135.0, 0, 'OTC', 'Sugar-free antacid syrup for quick relief from gas and acidity.', [
        ['DG-2601', 9, '2027-02-28']
      ]],
      ['MED-109', 'Telma 40 Tablet', 'Telmisartan (40mg)', 'Cardiovascular', 'Glenmark Pharmaceuticals', 228.0, 1, 'Schedule H', 'Angiotensin II receptor blocker for hypertension control.', [
        ['TL-2604', 50, '2027-12-31']
      ]],
      ['MED-110', 'Electral ORS Powder', 'Sodium Chloride + Potassium Chloride + Dextrose', 'Hydration & Electrolytes', 'FDC Ltd', 21.8, 0, 'OTC', 'WHO-formula oral rehydration salts for dehydration.', [
        ['EL-2610', 140, '2028-05-31']
      ]]
    ];

    for (const [code, name, salt, cat, mfr, price, rx, sched, desc, batches] of seedMedicines) {
      const res = await run(
        wrapper,
        `INSERT INTO medicines (code, name, salt_composition, category, manufacturer, price, rx_required, schedule_type, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [code, name, salt, cat, mfr, price, rx, sched, desc]
      );
      for (const [batchNo, qty, exp] of batches) {
        await run(
          wrapper,
          'INSERT INTO medicine_batches (medicine_id, batch_number, quantity, expiry_date) VALUES (?, ?, ?, ?)',
          [res.lastID, batchNo, qty, exp]
        );
      }
    }
  }
}

module.exports = {
  DB_PATH,
  openDatabase,
  initDatabase,
  run,
  get,
  all
};
