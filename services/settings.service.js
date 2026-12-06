import bcrypt from 'bcrypt'
import { StatusCodes as Status } from "http-status-codes"
import User from "#models/user.model.js"
import AppError from "#utils/appError.js"

class SettingsService {
  async handleNetlifyDeployment() {
    const response = await fetch(process.env.NETLIFY_DEPLOY_HOOK, { method: 'POST' })
    return response
  }

  async changeTheme(userId, theme) {
    await User.findByIdAndUpdate(
      userId, 
      { $set: { "preferences.theme": theme } },
      { new: true, runValidators: true }
    )
  }

  async toggleReOrder(userId, type, enabled) {
    const user = await User.findById(userId)

    if (!user) 
      throw new AppError('User not found', Status.NOT_FOUND)

    user.preferences = {
      ...user.preferences,
      dragDropEnabled: Object.assign({}, user.preferences.dragDropEnabled, { [type]: enabled })
    }

    await user.save()
  }

  async toggleCache(req) {
    const { type, value } = req.body
    const userId = req.user.id

    const allowedTypes = ["projects", "publications", "travelImages"]

    if (!allowedTypes.includes(type)) 
      throw new AppError("Invalid cache type", Status.BAD_REQUEST)

    const updatePath = `cacheToggles.${type}`;

    const updatedUser = await User.findByIdAndUpdate(
      userId, 
      { $set: { [updatePath]: value } },
      { new: true, runValidators: true }
    ).select('cacheToggles')

    if (!updatedUser) 
      throw new AppError("User not found", Status.NOT_FOUND)
  }

  async updateUserInfo(req) {
    const { email, name, country, city, phone, website } = req.body
    const userId = req.user.id
  
    const updatedUser = await User.findByIdAndUpdate(userId, { email, name, country, city, phone, website }, {
      new: true, 
      runValidators: true 
    })

    if (!updatedUser) 
      throw new AppError("User not found", Status.NOT_FOUND)
    return updatedUser
  }

  async deleteUserAccount(req) {
    const userId = req.user.id
    const { email } = req.body

    if (!email || email !== req.user.email) 
      throw new AppError("Email confirmation does not match", Status.BAD_REQUEST)
  
    const user = await User.findById(userId)
    if (!user) throw new AppError("User not found", Status.NOT_FOUND)
    
    await User.findByIdAndDelete(userId)
    return user
  }

  async updatePassword(req) {
    const { oldPassword, newPassword } = req.body
    const userId = req.user.id
    
    if (!oldPassword || !newPassword) 
      throw new AppError("Old password and new password fields are required", Status.BAD_REQUEST)
    
    const user = await User.findById(userId)
    if (!user) throw new AppError("User not found", Status.BAD_REQUEST)
    
    const isMatch = await bcrypt.compare(oldPassword, user.password)
    if (!isMatch) throw new AppError("Old password is incorrect", Status.BAD_REQUEST)

    user.password = newPassword
    await user.save()
    return user
  }
}

export default SettingsService