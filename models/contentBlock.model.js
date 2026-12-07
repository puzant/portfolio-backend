import mongoose from "mongoose"

const contentBlockSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true },
  label: { type: String, default: '' },
  value: { type: String, default: '' }
}, { timestamps: true })

export default mongoose.model('ContentBlock', contentBlockSchema)
