import ContentBlock from '#models/contentBlock.model.js'

class ContentBlockService {
  async list() {
    return ContentBlock.find().sort({ key: 1 }).lean()
  }

  async upsert(key, { value, label }) {
    return ContentBlock.findOneAndUpdate(
      { key },
      { $set: { value, ...(label !== undefined ? { label } : {}) } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean()
  }
}

export default ContentBlockService
