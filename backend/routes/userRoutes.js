const express = require('express');
const router = express.Router();
const mysql = require('mysql2');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'akshara',
  password: 'password123',
  database: 'cv_generator'
});

db.connect(err => {
  if (err) console.log("Database connection failed");
});
router.post('/', (req, res) => {
  const { name, email, phone, summary, experience = [], education = [], skills = [] } = req.body;

  db.beginTransaction(err => {
    if (err) return res.status(500).json(err);

    db.query(
      "INSERT INTO users (name,email,phone,summary) VALUES (?,?,?,?)",
      [name, email, phone, summary],
      (err, result) => {
        if (err) {
          return db.rollback(() => {
            res.status(500).json(err);
          });
        }

        const userId = result.insertId;

        // Insert Experience
        const experienceQueries = experience.map(exp => {
          return new Promise((resolve, reject) => {
            db.query(
              "INSERT INTO work_experience (user_id,company,role,start_date,end_date,description) VALUES (?,?,?,?,?,?)",
              [userId, exp.company, exp.role, exp.start_date, exp.end_date, exp.description],
              (err) => err ? reject(err) : resolve()
            );
          });
        });

        // Insert Education
        const educationQueries = education.map(edu => {
          return new Promise((resolve, reject) => {
            db.query(
              "INSERT INTO education (user_id,institution,degree,start_date,end_date) VALUES (?,?,?,?,?)",
              [userId, edu.institution, edu.degree, edu.start_date, edu.end_date],
              (err) => err ? reject(err) : resolve()
            );
          });
        });

        // Insert Skills
        const skillQueries = skills.map(skill => {
          return new Promise((resolve, reject) => {
            db.query(
              "INSERT INTO skills (user_id,skill_name) VALUES (?,?)",
              [userId, skill],
              (err) => err ? reject(err) : resolve()
            );
          });
        });

        Promise.all([...experienceQueries, ...educationQueries, ...skillQueries])
          .then(() => {
            db.commit(err => {
              if (err) {
                return db.rollback(() => {
                  res.status(500).json(err);
                });
              }
              res.status(201).json({ message: "CV Saved Successfully" });
            });
          })
          .catch(err => {
            db.rollback(() => {
              res.status(500).json(err);
            });
          });
      }
    );
  });
});
router.get('/', (req,res)=>{
  const page = parseInt(req.query.page) || 1;
  const limit = 5;
  const offset = (page - 1) * limit;

  db.query(
    "SELECT * FROM users LIMIT ? OFFSET ?",
    [limit, offset],
    (err,result)=>{
      if(err) return res.status(500).json(err);
      res.json(result);
    }
  );
});
router.get('/:id', (req,res)=>{
  const userId = req.params.id;

  const userQuery = "SELECT * FROM users WHERE id=?";
  const expQuery = "SELECT * FROM work_experience WHERE user_id=?";
  const eduQuery = "SELECT * FROM education WHERE user_id=?";
  const skillQuery = "SELECT * FROM skills WHERE user_id=?";

  db.query(userQuery, [userId], (err, user)=>{
    if(err) return res.status(500).json(err);

    db.query(expQuery, [userId], (err, experience)=>{
      if(err) return res.status(500).json(err);

      db.query(eduQuery, [userId], (err, education)=>{
        if(err) return res.status(500).json(err);

        db.query(skillQuery, [userId], (err, skills)=>{
          if(err) return res.status(500).json(err);

          res.json({
            ...user[0],
            experience,
            education,
            skills
          });
        });
      });
    });
  });
});
router.put('/:id', (req, res) => {
  const id = req.params.id;
  const { name, email, phone, summary } = req.body;

  db.query(
    "UPDATE users SET name=?, email=?, phone=?, summary=? WHERE id=?",
    [name, email, phone, summary, id],
    (err) => {
      if (err) return res.status(500).json(err);
      res.json({ message: "User updated successfully" });
    }
  );
});
module.exports = router;