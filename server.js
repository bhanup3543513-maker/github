
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 5000;
const uploadDir = path.join(__dirname, "uploads");

if (!process.env.ADMIN_USERNAME ||
    !process.env.ADMIN_PASSWORD ||
    !process.env.SESSION_SECRET) {
    throw new Error("Admin credentials or SESSION_SECRET missing in .env");
}

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.set("trust proxy", 1);

app.use(session({
    name: "scholarship.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: "sessions",
        ttl: 30 * 60
    }),
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 30 * 60 * 1000
    }
}));

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.redirect("/admin/login");
    }
    next();
}

// ================================
// DATABASE SCHEMA
// ================================

const applicationSchema = new mongoose.Schema({
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    dob: { type: String, required: true },
    gender: { type: String, required: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    mobile: { type: String, required: true },
    college: { type: String, required: true, trim: true },
    course: { type: String, required: true, trim: true },
    year: { type: String, required: true },
    previousPercentage: { type: Number, required: true, min: 0, max: 100 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pinCode: { type: String, required: true },
    scholarshipCategory: { type: String, required: true },
    annualFamilyIncome: { type: Number, required: true, min: 0 },

    marksheetFile: { type: String, default: null },
    incomeCertificateFile: { type: String, default: null },

    status: {
        type: String,
        enum: ["Pending", "Approved", "Rejected"],
        default: "Pending"
    },

    submittedAt: { type: Date, default: Date.now }
}, { collection: "applications" });

const ScholarshipApplication =
    mongoose.model("ScholarshipApplication", applicationSchema);

// ================================
// FILE UPLOAD
// ================================

const storage = multer.diskStorage({
    destination: (req, file, callback) => callback(null, uploadDir),

    filename: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();
        callback(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
    }
});

const allowedExtensions = new Set([".pdf", ".jpg", ".jpeg", ".png"]);
const allowedMimeTypes = new Set([
    "application/pdf",
    "image/jpeg",
    "image/png"
]);

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024, files: 2 },
    fileFilter: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (allowedExtensions.has(extension) &&
            allowedMimeTypes.has(file.mimetype)) {
            return callback(null, true);
        }

        callback(new Error("Only PDF, JPG and PNG files are allowed."));
    }
});

function removeUploadedFiles(files) {
    if (!files) return;

    for (const fileList of Object.values(files)) {
        for (const file of fileList) {
            try {
                fs.unlinkSync(file.path);
            } catch (error) {
                console.error("File cleanup error:", error.message);
            }
        }
    }
}

// ================================
// PUBLIC APPLICATION FORM
// ================================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/style.css", (req, res) => {
    res.sendFile(path.join(__dirname, "style.css"));
});

app.post(
    "/submit",
    upload.fields([
        { name: "marksheet", maxCount: 1 },
        { name: "incomeCertificate", maxCount: 1 }
    ]),
    async (req, res) => {
        try {
            const {
                fullName, dob, gender, email, mobile, college, course, year,
                previousPercentage, address, city, state, pinCode,
                scholarshipCategory, annualFamilyIncome
            } = req.body;

            const requiredValues = [
                fullName, dob, gender, email, mobile, college, course, year,
                previousPercentage, address, city, state, pinCode,
                scholarshipCategory, annualFamilyIncome
            ];

            if (requiredValues.some(
                value => value === undefined || String(value).trim() === ""
            )) {
                removeUploadedFiles(req.files);
                return res.status(400).send("Please complete all required fields.");
            }

            if (!/^\d{10}$/.test(String(mobile))) {
                removeUploadedFiles(req.files);
                return res.status(400).send("Mobile must contain 10 digits.");
            }

            if (!/^\d{6}$/.test(String(pinCode))) {
                removeUploadedFiles(req.files);
                return res.status(400).send("PIN code must contain 6 digits.");
            }

            const percentage = Number(previousPercentage);
            const familyIncome = Number(annualFamilyIncome);

            if (
                !Number.isFinite(percentage) ||
                percentage < 0 || percentage > 100 ||
                !Number.isFinite(familyIncome) || familyIncome < 0
            ) {
                removeUploadedFiles(req.files);
                return res.status(400).send("Invalid percentage or income.");
            }

            const application = new ScholarshipApplication({
                fullName, dob, gender, email, mobile, college, course, year,
                previousPercentage: percentage, address, city, state, pinCode,
                scholarshipCategory, annualFamilyIncome: familyIncome,
                marksheetFile: req.files?.marksheet?.[0]?.filename || null,
                incomeCertificateFile:
                    req.files?.incomeCertificate?.[0]?.filename || null
            });

            await application.save();

            res.status(201).send(`
                <h1>Application submitted successfully!</h1>
                <p>Your application has been saved.</p>
                <p>Application ID: ${escapeHtml(application._id)}</p>
                <a href="/">Back to form</a>
            `);
        } catch (error) {
            removeUploadedFiles(req.files);
            console.error("Application save error:", error.message);
            res.status(500).send("Could not save application.");
        }
    }
);

// ================================
// ADMIN LOGIN
// ================================

const loginPage = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Admin Login</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;
background:#080c18;color:white;font-family:Arial}
.login{width:min(390px,90%);padding:35px;background:#151c2e;
border:1px solid #28334b;border-radius:18px}
h1{color:#a78bfa}
p{color:#9ca9c0}
input{width:100%;padding:14px;margin:10px 0;background:#0b1220;
color:white;border:1px solid #35415c;border-radius:8px}
button{width:100%;padding:14px;margin-top:12px;background:#7655e9;
color:white;border:0;border-radius:8px;font-weight:bold;cursor:pointer}
.error{color:#fb7185}
</style>
</head>
<body>
<div class="login">
<h1>Admin Login</h1>
<p>Scholarship Management System</p>
{{ERROR}}
<form method="POST" action="/admin/login">
<input name="username" placeholder="Admin Username" required>
<input name="password" type="password" placeholder="Password" required>
<button type="submit">Login to Dashboard</button>
</form>
</div>
</body>
</html>`;

app.get("/admin/login", (req, res) => {
    if (req.session.admin) return res.redirect("/admin");
    res.send(loginPage.replace("{{ERROR}}", ""));
});

app.post("/admin/login", (req, res) => {
    const { username, password } = req.body;

    const usernameValid =
        typeof username === "string" &&
        username === process.env.ADMIN_USERNAME;

    const passwordValid =
        typeof password === "string" &&
        password.length > 0 &&
        password.length <= 200 &&
        password === process.env.ADMIN_PASSWORD;

    if (!usernameValid || !passwordValid) {
        return res.status(401).send(
            loginPage.replace(
                "{{ERROR}}",
                '<p class="error">Invalid username or password.</p>'
            )
        );
    }

    req.session.regenerate(error => {
        if (error) {
            console.error(error);
            return res.status(500).send("Could not create login session.");
        }

        req.session.admin = true;
        res.redirect("/admin");
    });
});

// ================================
// DASHBOARD
// ================================

app.get("/admin", requireAdmin, async (req, res) => {
    try {
        const search = String(req.query.search || "").trim().slice(0, 100);

        const filter = search ? {
            $or: [
                { fullName: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
                { mobile: { $regex: search, $options: "i" } }
            ]
        } : {};

        const [total, applications, categories, approved, rejected] =
            await Promise.all([
                ScholarshipApplication.countDocuments(),
                ScholarshipApplication.find(filter)
                    .sort({ submittedAt: -1 })
                    .limit(200)
                    .lean(),
                ScholarshipApplication.distinct("scholarshipCategory"),
                ScholarshipApplication.countDocuments({ status: "Approved" }),
                ScholarshipApplication.countDocuments({ status: "Rejected" })
            ]);

        const rows = applications.map(item => {
            const status = item.status || "Pending";
            const id = escapeHtml(item._id);

            return `
            <tr>
                <td>${escapeHtml(item.fullName)}</td>
                <td>${escapeHtml(item.email)}</td>
                <td>${escapeHtml(item.mobile)}</td>
                <td>${escapeHtml(item.course)}</td>
                <td>${escapeHtml(item.scholarshipCategory)}</td>
                <td><span class="status ${status.toLowerCase()}">
                    ${escapeHtml(status)}</span></td>
                <td class="actions">
                    <a class="view" href="/admin/applications/${id}">View</a>
                    <a class="edit" href="/admin/edit/${id}">Edit</a>

                    <form method="POST" action="/admin/status/${id}">
                        <input type="hidden" name="status" value="Approved">
                        <button class="approve" type="submit">Approve</button>
                    </form>

                    <form method="POST" action="/admin/status/${id}">
                        <input type="hidden" name="status" value="Rejected">
                        <button class="reject" type="submit">Reject</button>
                    </form>

                    <form method="POST" action="/admin/delete/${id}"
                    onsubmit="return confirm('Delete this application?')">
                        <button class="delete" type="submit">Delete</button>
                    </form>
                </td>
            </tr>`;
        }).join("");

        res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Scholarship Admin Dashboard</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#090d19;color:#e7eaf2;font-family:Arial}
.sidebar{position:fixed;inset:0 auto 0 0;width:230px;
background:#11182a;padding:28px 18px;border-right:1px solid #273149}
.brand{font-size:21px;font-weight:bold;color:#a78bfa;margin-bottom:38px}
.nav{display:block;padding:14px;margin:8px 0;color:#aeb9cf;
text-decoration:none;border-radius:8px}
.nav:hover,.nav.active{background:#282343;color:#c4b5fd}
.main{margin-left:230px;padding:35px;max-width:1600px}
.top{display:flex;justify-content:space-between;align-items:center;gap:15px;flex-wrap:wrap}
h1{margin:0;font-size:28px}
.muted{color:#929eb5}
.logout{background:#302039;color:#fda4af;padding:11px 16px;text-decoration:none;border-radius:8px}
.cards{display:grid;grid-template-columns:repeat(4,minmax(130px,1fr));gap:18px;margin:30px 0}
.card,.panel{background:#151e31;border:1px solid #27334b;border-radius:13px;padding:22px}
.card small{color:#9ca9c0}
.card h2{font-size:30px;margin:13px 0 0;color:#a78bfa}
.search{display:flex;gap:10px;margin:20px 0}
.search input{flex:1;min-width:0;padding:13px;background:#0a1120;color:white;border:1px solid #34415a;border-radius:8px}
.search button{background:#7655e9;color:white;border:0;padding:0 20px;border-radius:8px;cursor:pointer}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;min-width:1050px}
th,td{text-align:left;padding:14px 10px;border-bottom:1px solid #29334a}
th{color:#aeb9cf;font-size:13px}
td{font-size:13px}
.actions form{display:inline-block;margin:2px}
.view,.edit{color:#a78bfa;text-decoration:none;margin-right:7px}
.status{padding:6px 9px;border-radius:6px;font-size:12px;font-weight:bold}
.pending{background:#443719;color:#fcd34d}
.approved{background:#123d30;color:#6ee7b7}
.rejected{background:#48212d;color:#fda4af}
.approve,.reject,.delete{border:0;padding:8px;border-radius:6px;cursor:pointer}
.approve{background:#14532d;color:#bbf7d0}
.reject,.delete{background:#48212d;color:#fda4af}
@media(max-width:800px){
.sidebar{position:static;width:100%;padding:15px}
.brand{margin-bottom:12px}
.main{margin:0;padding:18px}
.cards{grid-template-columns:repeat(2,minmax(0,1fr))}
}
</style>
</head>
<body>
<aside class="sidebar">
<div class="brand">Scholar Admin</div>
<a class="nav active" href="/admin">Dashboard</a>
<a class="nav" href="/admin">Applications</a>
<a class="nav" href="/">Application Website</a>
<a class="nav" href="/admin/logout">Logout</a>
</aside>

<main class="main">
<div class="top">
<div>
<h1>Dashboard Overview</h1>
<p class="muted">Scholarship application management</p>
</div>
<a class="logout" href="/admin/logout">Logout</a>
</div>

<section class="cards">
<div class="card"><small>Total Applications</small><h2>${total}</h2></div>
<div class="card"><small>Categories</small><h2>${categories.length}</h2></div>
<div class="card"><small>Approved</small><h2>${approved}</h2></div>
<div class="card"><small>Rejected</small><h2>${rejected}</h2></div>
</section>

<section class="panel">
<h2>Student Applications</h2>
<form class="search" method="GET" action="/admin">
<input name="search" placeholder="Search name, email or mobile..."
value="${escapeHtml(search)}">
<button type="submit">Search</button>
</form>
<div class="table-wrap">
<table>
<thead>
<tr>
<th>Student</th><th>Email</th><th>Mobile</th>
<th>Course</th><th>Category</th><th>Status</th><th>Actions</th>
</tr>
</thead>
<tbody>
${rows || '<tr><td colspan="7">No applications found.</td></tr>'}
</tbody>
</table>
</div>
<p class="muted">Latest 200 matching records are displayed.</p>
</section>
</main>
</body>
</html>`);
    } catch (error) {
        console.error("Dashboard error:", error.message);
        res.status(500).send("Could not load dashboard.");
    }
});

// ================================
// APPROVE / REJECT
// ================================

app.post("/admin/status/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid application ID.");
        }

        const status = req.body.status;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).send("Invalid status.");
        }

        const result = await ScholarshipApplication.findByIdAndUpdate(
            req.params.id,
            { $set: { status } },
            { runValidators: true }
        );

        if (!result) return res.status(404).send("Application not found.");

        res.redirect("/admin");
    } catch (error) {
        console.error("Status update error:", error.message);
        res.status(500).send("Could not update status.");
    }
});

// ================================
// EDIT APPLICATION
// ================================

const editableFields = [
    "fullName", "dob", "gender", "email", "mobile",
    "college", "course", "year", "previousPercentage",
    "address", "city", "state", "pinCode",
    "scholarshipCategory", "annualFamilyIncome"
];

app.get("/admin/edit/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid application ID.");
        }

        const item = await ScholarshipApplication.findById(req.params.id).lean();
        if (!item) return res.status(404).send("Application not found.");

        const labels = {
            fullName: "Full Name",
            dob: "Date of Birth",
            gender: "Gender",
            email: "Email",
            mobile: "Mobile",
            college: "College",
            course: "Course",
            year: "Year",
            previousPercentage: "Previous Percentage",
            address: "Address",
            city: "City",
            state: "State",
            pinCode: "PIN Code",
            scholarshipCategory: "Scholarship Category",
            annualFamilyIncome: "Annual Family Income"
        };

        const inputs = editableFields.map(key => `
            <label>${labels[key]}</label>
            <input name="${key}" value="${escapeHtml(item[key])}" required>
        `).join("");

        res.send(`
        <!DOCTYPE html>
        <html><head><meta charset="UTF-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Edit Application</title>
        <style>
        body{background:#090d19;color:#eee;font-family:Arial;padding:25px}
        main{max-width:650px;margin:auto;background:#151e31;padding:25px;border-radius:14px}
        label{display:block;margin-top:15px;color:#c4b5fd}
        input{width:100%;box-sizing:border-box;padding:12px;margin-top:6px;
        background:#0a1120;color:white;border:1px solid #34415a;border-radius:7px}
        button{margin-top:20px;padding:13px 22px;background:#7655e9;
        color:white;border:0;border-radius:7px;cursor:pointer}
        a{color:#a78bfa;margin-left:15px}
        </style></head>
        <body><main>
        <h1>Edit Student Application</h1>
        <form method="POST" action="/admin/edit/${escapeHtml(item._id)}">
        ${inputs}
        <button type="submit">Save Changes</button>
        <a href="/admin">Cancel</a>
        </form>
        </main></body></html>`);
    } catch (error) {
        console.error("Edit page error:", error.message);
        res.status(500).send("Could not open edit page.");
    }
});

app.post("/admin/edit/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid application ID.");
        }

        const updates = {};

        for (const field of editableFields) {
            if (typeof req.body[field] !== "string" ||
                !req.body[field].trim()) {
                return res.status(400).send(`Invalid ${field}.`);
            }
            updates[field] = req.body[field].trim();
        }

        updates.email = updates.email.toLowerCase();
        updates.previousPercentage = Number(updates.previousPercentage);
        updates.annualFamilyIncome = Number(updates.annualFamilyIncome);

        if (!/^\d{10}$/.test(updates.mobile) ||
            !/^\d{6}$/.test(updates.pinCode) ||
            !Number.isFinite(updates.previousPercentage) ||
            updates.previousPercentage < 0 ||
            updates.previousPercentage > 100 ||
            !Number.isFinite(updates.annualFamilyIncome) ||
            updates.annualFamilyIncome < 0) {
            return res.status(400).send("Please check mobile, PIN, percentage and income.");
        }

        const result = await ScholarshipApplication.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!result) return res.status(404).send("Application not found.");

        res.redirect(`/admin/applications/${result._id}`);
    } catch (error) {
        console.error("Edit save error:", error.message);
        res.status(500).send("Could not update application.");
    }
});

// ================================
// VIEW APPLICATION DETAILS
// ================================

app.get("/admin/applications/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid application ID.");
        }

        const item = await ScholarshipApplication.findById(req.params.id).lean();
        if (!item) return res.status(404).send("Application not found.");

        const fields = [
            ["Full Name", item.fullName],
            ["Date of Birth", item.dob],
            ["Gender", item.gender],
            ["Email", item.email],
            ["Mobile", item.mobile],
            ["College", item.college],
            ["Course", item.course],
            ["Year", item.year],
            ["Previous Percentage", item.previousPercentage],
            ["Address", item.address],
            ["City", item.city],
            ["State", item.state],
            ["PIN Code", item.pinCode],
            ["Scholarship Category", item.scholarshipCategory],
            ["Annual Family Income", item.annualFamilyIncome],
            ["Application Status", item.status || "Pending"],
            ["Submitted At", item.submittedAt]
        ];

        const details = fields.map(([key, value]) =>
            `<p><b>${escapeHtml(key)}:</b> ${escapeHtml(value)}</p>`
        ).join("");

        const documents = `
            <p>Marksheet:
            ${item.marksheetFile
                ? `<a href="/admin/documents/${encodeURIComponent(item.marksheetFile)}">View / Download</a>`
                : "Not uploaded"}</p>
            <p>Income Certificate:
            ${item.incomeCertificateFile
                ? `<a href="/admin/documents/${encodeURIComponent(item.incomeCertificateFile)}">View / Download</a>`
                : "Not uploaded"}</p>`;

        res.send(`
        <!DOCTYPE html>
        <html><head><meta charset="UTF-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Student Details</title>
        <style>
        body{background:#090d19;color:#e7eaf2;font-family:Arial;padding:25px}
        main{max-width:750px;margin:30px auto;background:#151e31;padding:28px;border-radius:14px}
        p{padding:10px;border-bottom:1px solid #29334a}
        a{color:#a78bfa}h1{color:#a78bfa}
        </style></head>
        <body><main>
        <h1>Student Details</h1>
        ${details}
        <h2>Uploaded Documents</h2>
        ${documents}
        <p><a href="/admin/edit/${item._id}">Edit Application</a></p>
        <a href="/admin">Back to Dashboard</a>
        </main></body></html>`);
    } catch (error) {
        console.error(error.message);
        res.status(500).send("Could not load student details.");
    }
});

// ================================
// PROTECTED DOCUMENT ACCESS
// ================================

app.get("/admin/documents/:filename", requireAdmin, async (req, res) => {
    try {
        const filename = path.basename(req.params.filename);

        const exists = await ScholarshipApplication.exists({
            $or: [
                { marksheetFile: filename },
                { incomeCertificateFile: filename }
            ]
        });

        if (!exists) return res.status(404).send("Document not found.");

        const filePath = path.join(uploadDir, filename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).send("Document file is missing.");
        }

        res.download(filePath);
    } catch (error) {
        console.error(error.message);
        res.status(500).send("Could not access document.");
    }
});

// ================================
// DELETE APPLICATION
// ================================

app.post("/admin/delete/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid application ID.");
        }

        const application = await ScholarshipApplication.findById(req.params.id);
        if (!application) return res.status(404).send("Application not found.");

        const files = [
            application.marksheetFile,
            application.incomeCertificateFile
        ];

        await ScholarshipApplication.deleteOne({ _id: application._id });

        for (const filename of files) {
            if (filename) {
                const filePath = path.join(uploadDir, path.basename(filename));
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            }
        }

        res.redirect("/admin");
    } catch (error) {
        console.error("Delete error:", error.message);
        res.status(500).send("Could not delete application.");
    }
});

// ================================
// LOGOUT
// ================================

app.get("/admin/logout", requireAdmin, (req, res) => {
    req.session.destroy(error => {
        if (error) return res.status(500).send("Logout failed.");
        res.clearCookie("scholarship.sid");
        res.redirect("/admin/login");
    });
});

// ================================
// ERROR HANDLING
// ================================

app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        const message = error.code === "LIMIT_FILE_SIZE"
            ? "Each uploaded file must be 5 MB or smaller."
            : "There was a problem with the uploaded files.";

        return res.status(400).send(message);
    }

    if (error) {
        return res.status(400).send(error.message || "Invalid request.");
    }

    next();
});

// ================================
// START SERVER
// ================================

async function startServer() {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is missing from .env");
    }

    await mongoose.connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 10000
    });

    console.log("MongoDB Connected Successfully!");

    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
        console.log(`Admin Login: http://localhost:${PORT}/admin/login`);
    });
}

startServer().catch(error => {
    console.error("Server startup error:", error.message);
    process.exit(1);
});
