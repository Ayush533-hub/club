import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json());

/* 🔗 CONNECT MONGODB */
mongoose.connect('mongodb://127.0.0.1:27017/clubdb')
.then(() => console.log("MongoDB Connected ✅"))
.catch(err => console.log(err));
/* 📦 SCHEMA */
const noticeSchema = new mongoose.Schema({
    title: { type: String, required: true },
    club: { type: String, required: true },
    content: { type: String, required: true },
    priority: String,
    status: { type: String, default: 'NOTICE' },
    createdAt: { type: Date, default: Date.now }
});

const Notice = mongoose.model('Notice', noticeSchema);

/* 📥 GET ALL NOTICES */
app.get('/', (req, res) => {
    res.send("Backend is running 🚀");
});

app.get('/api/notices', async (req, res) => {
    try {
        const { club } = req.query;
        let filter = {};
        
        if (club && club !== 'all') {
            filter = { club };
        }
        
        const notices = await Notice.find(filter).sort({ createdAt: -1 });
        res.json(notices);
    } catch (err) {
        console.error("GET notices error:", err);
        res.status(500).json({ message: "Error fetching notices ❌", error: err.message });
    }
});

/* 📤 POST NOTICE */
app.post('/api/notices', async (req, res) => {
    try {
        const { title, club, content, priority, status } = req.body;
        
        if (!title || !club || !content) {
            return res.status(400).json({ message: "Missing required fields: title, club, content ❌" });
        }
        
        const notice = new Notice({
            title,
            club,
            content,
            priority: priority || 'Normal',
            status: status || 'NOTICE',
            createdAt: new Date()
        });
        
        await notice.save();
        res.json({ message: "Saved to DB ✅", id: notice._id, notice });
    } catch (err) {
        console.error("POST error:", err);
        res.status(500).json({ message: "Error saving notice ❌", error: err.message });
    }
});

/* 🗑️ DELETE NOTICE */
app.delete('/api/notices/:id', async (req, res) => {
    try {
        const result = await Notice.findByIdAndDelete(req.params.id);
        if (!result) {
            return res.status(404).json({ message: "Notice not found ❌" });
        }
        res.json({ message: "Notice deleted ✅" });
    } catch (err) {
        res.status(500).json({ message: "Error deleting notice ❌", error: err.message });
    }
});

/* 🚀 SERVER */
app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});