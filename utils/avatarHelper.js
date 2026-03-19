// 头像处理工具类
const avatarHelper = {
  /**
   * 方案1：下载微信头像并上传到云存储（推荐方案）
   * @param {string} avatarUrl - 微信头像URL
   * @param {string} openId - 用户OpenID
   * @returns {Promise<string>} 云存储URL或空字符串
   */
  async uploadToCloudStorage(avatarUrl, openId) {
    try {
      console.log('=== 方案1：下载并上传到云存储 ===')
      console.log('头像URL:', avatarUrl)
      console.log('OpenID:', openId)

      // 1. 下载微信头像到本地
      const downloadRes = await this.downloadAvatar(avatarUrl)
      console.log('下载成功:', downloadRes.tempFilePath)

      // 2. 上传到云存储
      const uploadRes = await this.uploadFileToCloud(downloadRes.tempFilePath, openId)
      console.log('上传成功:', uploadRes.fileID)

      return uploadRes.fileID
    } catch (err) {
      console.error('方案1失败:', err)
      // 尝试方案2
      return this.tryAlternativeMethod(avatarUrl)
    }
  },

  /**
   * 方案2：直接使用微信头像URL（备用方案）
   * @param {string} avatarUrl - 微信头像URL
   * @returns {Promise<string>} 微信头像URL
   */
  async useWechatAvatarUrl(avatarUrl) {
    console.log('=== 方案2：直接使用微信头像URL ===')
    console.log('头像URL:', avatarUrl)
    return avatarUrl
  },

  /**
   * 下载头像到本地
   * @param {string} url - 头像URL
   * @returns {Promise<object>} 下载结果
   */
  downloadAvatar(url) {
    return new Promise((resolve, reject) => {
      console.log('开始下载头像:', url)

      wx.downloadFile({
        url: url,
        success: (res) => {
          console.log('下载回调 - statusCode:', res.statusCode)
          console.log('下载回调 - tempFilePath:', res.tempFilePath)

          if (res.statusCode === 200) {
            // 验证文件是否有效
            wx.getFileInfo({
              filePath: res.tempFilePath,
              success: (fileInfo) => {
                console.log('文件验证成功 - 大小:', fileInfo.size, 'bytes')
                resolve(res)
              },
              fail: (err) => {
                console.error('文件验证失败:', err)
                reject(new Error('下载的文件无效'))
              }
            })
          } else {
            reject(new Error('下载失败，状态码:' + res.statusCode))
          }
        },
        fail: (err) => {
          console.error('下载失败:', err)
          reject(err)
        }
      })
    })
  },

  /**
   * 上传文件到云存储
   * @param {string} filePath - 本地文件路径
   * @param {string} openId - 用户OpenID
   * @returns {Promise<object>} 上传结果
   */
  uploadFileToCloud(filePath, openId) {
    return new Promise((resolve, reject) => {
      console.log('开始上传到云存储')
      console.log('文件路径:', filePath)
      console.log('OpenID:', openId)

      const timestamp = Date.now()
      const cloudPath = `avatars/${openId}_${timestamp}.jpg`

      console.log('云存储路径:', cloudPath)

      wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: filePath,
        success: (res) => {
          console.log('上传成功 - fileID:', res.fileID)
          resolve(res)
        },
        fail: (err) => {
          console.error('上传失败:', err)
          reject(err)
        }
      })
    })
  },

  /**
   * 尝试备用方案
   * @param {string} avatarUrl - 微信头像URL
   * @returns {Promise<string>} 头像URL或空字符串
   */
  async tryAlternativeMethod(avatarUrl) {
    console.log('=== 尝试备用方案 ===')

    try {
      // 直接返回微信头像URL
      return await this.useWechatAvatarUrl(avatarUrl)
    } catch (err) {
      console.error('所有方案都失败了:', err)
      // 返回空字符串，使用默认头像
      return ''
    }
  },

  /**
   * 智能处理头像（自动选择最佳方案）
   * @param {string} avatarUrl - 微信头像URL
   * @param {string} openId - 用户OpenID
   * @returns {Promise<string>} 头像URL
   */
  async handleAvatar(avatarUrl, openId) {
    console.log('=== 智能处理头像 ===')
    console.log('头像URL:', avatarUrl)
    console.log('OpenID:', openId)

    if (!avatarUrl) {
      console.log('头像URL为空，使用默认头像')
      return ''
    }

    try {
      // 尝试方案1：下载并上传到云存储
      return await this.uploadToCloudStorage(avatarUrl, openId)
    } catch (err) {
      console.error('方案1失败，尝试方案2:', err)
      try {
        // 尝试方案2：直接使用微信头像URL
        return await this.useWechatAvatarUrl(avatarUrl)
      } catch (err2) {
        console.error('方案2也失败了:', err2)
        // 使用默认头像
        return ''
      }
    }
  }
}

module.exports = avatarHelper
