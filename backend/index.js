// Importamos dependencias
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import productRoutes from "./routes/productRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import publicationRoutes from "./routes/publicationRoutes.js";

// Configuración inicial
dotenv.config();

const app = express();
const prisma = new PrismaClient();

// ==================== CORS MEJORADO ====================
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  credentials: true,
  optionsSuccessStatus: 204
}));

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🔥 RUTAS
app.use("/api/products", productRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/publication", publicationRoutes);

// Servir imágenes
app.use("/uploads", express.static("uploads"));

// =============================
// 🔐 REGISTER
// =============================
app.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const existe = await prisma.user.findUnique({ where: { email } });
    if (existe) {
      return res.status(400).json({ message: 'El email ya está registrado' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    let assignedRole = 'CLIENTE';
    const adminEmails = ['ayfdelivery@gmail.com', 'admin@ayf.com'];
    if (adminEmails.includes(email)) {
      assignedRole = 'ADMIN';
    }
    const nuevoUsuario = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: assignedRole,
      },
    });
    res.status(201).json({
      message: 'Usuario creado correctamente',
      usuario: {
        id: nuevoUsuario.id,
        name: nuevoUsuario.name,
        email: nuevoUsuario.email,
        role: nuevoUsuario.role,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============================
// 🔐 LOGIN
// =============================
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const usuario = await prisma.user.findUnique({ where: { email } });
    if (!usuario) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }
    const passwordValido = await bcrypt.compare(password, usuario.password);
    if (!passwordValido) {
      return res.status(401).json({ message: 'Contraseña incorrecta' });
    }
    const token = jwt.sign(
      { id: usuario.id, role: usuario.role },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );
    res.status(200).json({
      message: 'Login exitoso',
      token,
      usuario: {
        id: usuario.id,
        name: usuario.name,
        email: usuario.email,
        role: usuario.role
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============================
// 🚀 SERVER
// =============================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Servidor AyF corriendo en puerto ${PORT}`);
});