using BlogApp.API.DTO;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BlogApp.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "SuperAdmin, Admin")]
    public class AdminOperationsController(
        UserManager<IdentityUser> userManager,
        ILogger<AdminOperationsController> logger)
        : ControllerBase
    {

        [HttpGet("PendingCreatorRequests")]
        public async Task<IList<CreatorAccessRequestDto>> GetPendingCreatorAccessRequests()
        {
            var usersWithClaim = await userManager.GetUsersForClaimAsync(
                new Claim("creator_request", "true"));

            var pendingRequests = new List<CreatorAccessRequestDto>();

            foreach (var user in usersWithClaim)
            {
                var roles = await userManager.GetRolesAsync(user);
                if (!roles.Contains("Creator"))
                {
                    var claims = await userManager.GetClaimsAsync(user);
                    var requestedAtClaim = claims.FirstOrDefault(c => c.Type == "creator_requested_at");

                    DateTimeOffset requestedAt = DateTimeOffset.UtcNow;
                    if (requestedAtClaim != null 
                        && DateTimeOffset.TryParse(requestedAtClaim.Value, out var parsedDate))
                    {
                        requestedAt = parsedDate;
                    }

                    pendingRequests.Add(new CreatorAccessRequestDto
                    {
                        UserId = user.Id,
                        UserName = user.UserName!,
                        RequestedAt = requestedAt
                    });
                }
            }

            return pendingRequests;
        }


        [HttpPost("HandleCreatorAccessRequest")]
        public async Task<IActionResult> HandleCreatorAccessRequest(string userId, bool isApproved)
        {
            var user = await userManager.FindByIdAsync(userId);
            if (user == null)
            {
                return NotFound();
            }

            var claims = await userManager.GetClaimsAsync(user);
            var hasRequest = claims.Any(c => c.Type == "creator_request" && c.Value == "true");
            if (!hasRequest)
            {
                return BadRequest(new { message = "No pending creator access request found" });
            }

            var roles = await userManager.GetRolesAsync(user);
            if (isApproved && !roles.Contains("Creator"))
            {
                var addRoleResult = await userManager.AddToRoleAsync(user, "Creator");
                if (!addRoleResult.Succeeded)
                {
                    return IdentityOperationFailed(
                        user.Id,
                        "The Creator role could not be granted. The request remains pending.",
                        addRoleResult);
                }

                //TODO: server-side token invalidation and refresh mechanism - For Phase 2
            }

            var removeClaimsResult = await RemoveCreatorRequestClaims(user);
            if (!removeClaimsResult.Succeeded)
            {
                var detail = isApproved
                    ? "Creator access may have been granted, but the request claims could not be removed. Verify the user's role before retrying."
                    : "The request claims could not be removed, so the request remains pending.";

                return IdentityOperationFailed(user.Id, detail, removeClaimsResult);
            }

            return Ok(new
            {
                message = isApproved ? "Creator access granted" : "Creator access denied",
                userId = user.Id,
                email = user.Email,
                approved = isApproved
            });
        }

        private async Task<IdentityResult> RemoveCreatorRequestClaims(IdentityUser user)
        {
            var claims = await userManager.GetClaimsAsync(user);
            var requestClaims = claims
                .Where(claim =>
                    (claim.Type == "creator_request" && claim.Value == "true") ||
                    claim.Type == "creator_requested_at")
                .ToList();

            return requestClaims.Count == 0
                ? IdentityResult.Success
                : await userManager.RemoveClaimsAsync(user, requestClaims);
        }

        private IActionResult IdentityOperationFailed(
            string userId,
            string detail,
            IdentityResult result)
        {
            var errors = string.Join("; ", result.Errors.Select(error =>
                $"{error.Code}: {error.Description}"));
            logger.LogError(
                "Creator access update failed for user {UserId}. Identity errors: {Errors}",
                userId,
                errors);

            return Problem(
                title: "Creator access update failed",
                detail: detail,
                statusCode: StatusCodes.Status500InternalServerError);
        }
    }
}
