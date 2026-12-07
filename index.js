import cors from 'cors'
import path from 'path'
import morgan from 'morgan'
import express from 'express'
import mongoose from 'mongoose'
import { fileURLToPath } from 'url'
import cookieParser from 'cookie-parser'
import { v2 as cloudinary } from 'cloudinary'

import { keepAliveJob } from './jobs/keepAlive.js'
import { cacheWarmerJob } from './jobs/cacheWarmer.js'
import RediSConnection from './config/redis.js'

//  API Routes
import authRoute from './routes/auth.route.js'
import projectsRoute from './routes/projects.route.js'
import settingsRoute from './routes/settings.route.js'
import caseStudies from './routes/caseStudies.route.js'
import publicationsRoute from './routes/publications.route.js'
import travelImagesRoute from './routes/travelImages.route.js'
import contentBlocksRoute from './routes/contentBlocks.route.js'
import renderRoutes from './routes/render.route.js'

import errorHandler from './middlewares/error.middleware.js'
import apiNotFoundHandler from './middlewares/apiNotFoundHandler.middleware.js'
import viewNotFoundHandler from './middlewares/viewNotFoundHandler.js'

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

const app = express()
const PORT = process.env.PORT
const MONGO_URI = process.env.MONGO_URI
const __fileName = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__fileName)
const redisConnection = new RediSConnection()
const redis = redisConnection.getConnection()

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'))
app.use(express.static('public'))

app.use(cookieParser())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(morgan('dev'))

app.use(cors({
  credentials: true,
  origin: [process.env.FRONT_END_URL, process.env.FRONT_END_LOCAL_URL],
  methods: ['GET', 'POST', 'DELETE', 'PATCH', 'OPTIONS']
}))

//  Register routes
app.use(renderRoutes)
app.use('/v1/publications', publicationsRoute)
app.use('/v1/case-studies', caseStudies)
app.use('/v1/projects', projectsRoute)
app.use('/v1/travel-images', travelImagesRoute)
app.use('/v1/content', contentBlocksRoute)
app.use('/v1/auth', authRoute)
app.use('/v1/settings', settingsRoute)

app.use("/v1/", apiNotFoundHandler)
app.use(viewNotFoundHandler)
app.use(errorHandler)

keepAliveJob.start()
cacheWarmerJob.start()

mongoose.connect(MONGO_URI, {  useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err))

redis.on('connect', () => {
  console.log('✅ Connected to Redis');
})

redis.on('error', (err) => {
  console.error('❌ Redis connection error:', err);
})

app.listen(PORT, async () => {
  console.log(`Server is running on http://localhost:${PORT}`);

  try {
    const emailWorker = (await import('./workers/email.worker.js')).default
    console.log('✅ Email worker started and listening for jobs')
    global.emailWorker = emailWorker
  } catch(err) {
    console.error('❌ Failed to start email worker:', err.message) 
  }
})

process.on('SIGTERM', async () => {
  if (global.emailWorker)
    await global.emailWorker.close()

  await mongoose.connection.close()
  process.exit(0)
})