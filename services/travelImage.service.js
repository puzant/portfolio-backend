import { v2 as cloudinary } from 'cloudinary'
import { StatusCodes as Status, StatusCodes } from 'http-status-codes'
import TravelImage from '#models/travelImage.model.js'
import AppError from '#utils/appError.js'
import { isProduction } from '#utils/environment.js'

class TravelImageService {
  constructor(cache) {
    this.cache = cache
    this.cacheKey = 'travelImages'
  }

  async getAll(user = null, filters = {}) {
    const { country = 'all' } = filters
    const useCache = user?.cacheToggles.travelImages

    if (country !== 'all') {
      return TravelImage.find({ country }).sort({ order: 1 }).lean()
    }

    if (!useCache) {
      return TravelImage.find().sort({ order: 1 }).lean()
    }
  
    let images = this.cache.get(this.cacheKey)
    
    if (!images) {
      images = await TravelImage.find().sort({ order: 1 }).lean()
      this.cache.set(this.cacheKey, images, 43200)
    }

    return images
  }

  async getById(id) {
    const travelImages = await this.getAll()
    const travelImage = travelImages.find(t => t._id.toString() === id.toString())

    if (!travelImage) {
      throw new AppError('Travel Image was not found', StatusCodes.NOT_FOUND)
    }

    return travelImage
  }

  async fetchTravelImagesFromCloudinary() {
    try {
      const result = await cloudinary.api.resources({
        type: 'upload',
        prefix: 'travels',
        max_results: 50
      })

      const webpImages = result.resources.map(resource => ({
        url: cloudinary.url(resource.public_id, {
          transformation: [
            { width: 384, crop: 'fill', format: 'webp', quality: 'auto' }
          ],
        }),
        display_name: resource.display_name,
        asset_id: resource.asset_id,
        public_id: resource.public_id
      }))

      return webpImages
    } catch (error) {
      throw new AppError(err.message, Status.INTERNAL_SERVER_ERROR)
    }
  }

  async uploadTravelImage(filePath, body) {
    const totalDocuments = await this.getAll()

    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'travels',
      format: 'webp',
      quality: 'auto:good',
      resource_type: 'image',
    })
    
    if (!result.secure_url) {
      throw new AppError('Cloudinary upload failed', StatusCodes.INTERNAL_SERVER_ERROR);
    }

    const optimizedUrl = cloudinary.url(result.public_id, {
      transformation: [
        { width: 384, crop: 'scale', quality: 'auto' },
        { fetch_format: 'auto' }
      ]
    })
  
    const imageDoc = new TravelImage({
      url: optimizedUrl,
      display_name: body.displayName,
      asset_id: result.asset_id,
      public_id: result.public_id,
      country: body.country,
      order: totalDocuments.length + 1
    })
    
    await imageDoc.save()
    this.cache.del(this.cacheKey)
    return imageDoc
  }

  async updateTravelImage(id, updates) {
    const travelImage = await TravelImage.findById(id)
    if (!travelImage) 
      throw new AppError("Travel image not found", StatusCodes.NOT_FOUND)

    Object.assign(travelImage, updates)
    await travelImage.save()

    this.cache.del(this.cacheKey)
    return travelImage
  }

  async removeTravelImage(publicId, id) {
    const travelImageToDelete = await TravelImage.findById(id)
    if (!travelImageToDelete) throw new AppError("Travel Image not found", Status.NOT_FOUND)

    this.removeFromCloudinary(publicId)
    
    await travelImageToDelete.deleteOne()
    this.cache.del(this.cacheKey)
  }

  async removeFromCloudinary(publicId) {
    if (isProduction()) 
      await cloudinary.uploader.destroy('travels/' + publicId)
  }

  async syncCloudinaryImagesToMongo() {
   const images = await this.fetchTravelImagesFromCloudinary()
   const addedImages = []
   let order = 1

   for (const image of images) {
    const exists = await TravelImage.findOne({ public_id: image.public_id })

    if (!exists) {
      const imageDoc = new TravelImage({
        url: image.url,
        display_name: image.display_name,
        asset_id: image.asset_id,
        public_id: image.public_id,
        order: order++
      })
      
      await imageDoc.save()
      addedImages.push(imageDoc)
    }
   }

   return { addedCount: addedImages.length }
  }

  async reorderTravelImages(newOrderIds) {
    const bulkOps = newOrderIds.map((id, index) => ({
      updateOne: { 
        filter: { _id: id }, 
        update: { $set: { order: index } } 
      }
    }))
    
    const res = await TravelImage.bulkWrite(bulkOps)
    this.cache.del(this.cacheKey)
    return res
  }
}

export default TravelImageService