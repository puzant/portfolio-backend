import { StatusCodes as Status } from 'http-status-codes'
import asyncHandler from 'express-async-handler'
import ApiResponse from '#utils/apiResponse.js'
import AppError from '#utils/appError.js'

class ContentBlockController {
  constructor(contentBlockService) {
    this.contentBlockService = contentBlockService
  }

  getAllContentBlocks = asyncHandler(async (req, res) => {
    const contentBlocks = await this.contentBlockService.list()
    return res.status(Status.OK).json(ApiResponse.successResponse("Content blocks retrieved successfully", contentBlocks))
  })

  upsertContentBlock = asyncHandler(async (req, res) => {
    const { key } = req.params
    const { value, label } = req.body

    if (!key || typeof value !== 'string')
      throw new AppError("Key and value are required", Status.BAD_REQUEST)

    if (!/^[A-Za-z0-9._-]+$/.test(key))
      throw new AppError("Key may only contain letters, numbers, dots, dashes and underscores", Status.BAD_REQUEST)

    const contentBlock = await this.contentBlockService.upsert(key.trim(), { value, label })
    return res.status(Status.OK).json(ApiResponse.successResponse("Content block saved successfully", contentBlock))
  })

  renderContentBlocksPage = asyncHandler(async (req, res) => {
    const contentBlocks = await this.contentBlockService.list()

    return res.render('content/contentBlocksPage', {
      contentBlocks,
      title: 'Site Content'
    })
  })
}

export default ContentBlockController
