import express from "express"
import authMiddleware from '#middlewares/auth.middleware.js'
import restrictTo from '#middlewares/role.middleware.js'
import ContentBlockService from '#services/contentBlock.service.js'
import ContentBlockController from '#controllers/contentBlock.controller.js'

const router = express.Router()
const contentBlockService = new ContentBlockService()
const contentBlockController = new ContentBlockController(contentBlockService)

router.get('/', contentBlockController.getAllContentBlocks)
router.put('/:key', authMiddleware, restrictTo('admin'), contentBlockController.upsertContentBlock)

export default router
