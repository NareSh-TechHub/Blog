using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BlogApp.API.Controllers
{
    [Authorize(Roles = "Creator,Admin,SuperAdmin")]
    [ApiController]
    [Route("api/blogpost-images")]
    public class BlogPostImagesController : ControllerBase
    {
        private const long MaxImageSizeBytes = 10 * 1024 * 1024;
        private readonly string _imageDirectory;
        private readonly ILogger<BlogPostImagesController> _logger;

        public BlogPostImagesController(
            IConfiguration configuration,
            IWebHostEnvironment environment,
            ILogger<BlogPostImagesController> logger)
        {
            var configuredPath = configuration["ImageStorage:Path"];
            _imageDirectory = string.IsNullOrWhiteSpace(configuredPath)
                ? Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "BlogApp",
                    "images")
                : Path.IsPathRooted(configuredPath)
                    ? configuredPath
                    : Path.Combine(environment.ContentRootPath, configuredPath);

            _logger = logger;
        }

        [HttpPost]
        [RequestSizeLimit(MaxImageSizeBytes + 1024 * 1024)]
        public async Task<IActionResult> Upload([FromForm] IFormFile? file, CancellationToken cancellationToken)
        {
            if (file is null || file.Length == 0)
                return BadRequest("Select an image to upload.");

            if (file.Length > MaxImageSizeBytes)
                return BadRequest("Images must be 10 MB or smaller.");

            var (extension, contentType) = await GetImageTypeAsync(file, cancellationToken);
            if (extension is null || contentType is null)
                return BadRequest("Only valid JPEG, PNG, GIF, and WebP images are supported.");

            var fileName = $"{Guid.NewGuid():N}{extension}";
            var destinationPath = Path.Combine(_imageDirectory, fileName);

            try
            {
                Directory.CreateDirectory(_imageDirectory);
                await using var destination = new FileStream(
                    destinationPath,
                    FileMode.CreateNew,
                    FileAccess.Write,
                    FileShare.None,
                    bufferSize: 81920,
                    useAsync: true);
                await file.CopyToAsync(destination, cancellationToken);
            }
            catch (IOException exception)
            {
                _logger.LogError(exception, "Failed to write uploaded blog image.");
                return Problem("The image could not be saved.");
            }
            catch (UnauthorizedAccessException exception)
            {
                _logger.LogError(exception, "The image storage directory is not writable.");
                return Problem("Image storage is not available.");
            }

            return Ok(new
            {
                url = $"/uploads/blog-images/{fileName}",
                contentType
            });
        }

        private static async Task<(string? Extension, string? ContentType)> GetImageTypeAsync(
            IFormFile file,
            CancellationToken cancellationToken)
        {
            var header = new byte[12];
            await using var stream = file.OpenReadStream();
            var bytesRead = await stream.ReadAsync(header, cancellationToken);

            if (bytesRead >= 3 &&
                header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
                return (".jpg", "image/jpeg");

            if (bytesRead >= 8 &&
                header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E &&
                header[3] == 0x47 && header[4] == 0x0D && header[5] == 0x0A &&
                header[6] == 0x1A && header[7] == 0x0A)
                return (".png", "image/png");

            if (bytesRead >= 6 &&
                header[0] == 0x47 && header[1] == 0x49 && header[2] == 0x46 &&
                header[3] == 0x38 && (header[4] == 0x37 || header[4] == 0x39) &&
                header[5] == 0x61)
                return (".gif", "image/gif");

            if (bytesRead >= 12 &&
                header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 &&
                header[3] == 0x46 && header[8] == 0x57 && header[9] == 0x45 &&
                header[10] == 0x42 && header[11] == 0x50)
                return (".webp", "image/webp");

            return (null, null);
        }
    }
}
