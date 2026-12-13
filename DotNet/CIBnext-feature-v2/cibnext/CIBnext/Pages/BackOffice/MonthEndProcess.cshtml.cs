using CIBnext.BLL;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using System;
using System.Threading;

namespace CIBnext.Pages.BackOffice
{
    // TODO: replace "ADMIN" with the role code(s) your supervisor gives for this page,
    // for example "1001,ADMIN". Month end changes live data, so keep it restricted.
    [Authorize(Roles = "ADMIN")]
    public class MonthEndProcessModel : PageModel
    {
        // Only one month end step may run at a time, across all users.
        private static readonly SemaphoreSlim _stepLock = new SemaphoreSlim(1, 1);

        private readonly IConfiguration _configuration;
        private readonly ILogger<MonthEndProcessModel> _logger;

        public MonthEndProcessModel(
            IConfiguration configuration,
            ILogger<MonthEndProcessModel> logger)
        {
            _configuration = configuration;
            _logger = logger;
        }

        public void OnGet()
        {
        }

        // AJAX handlers: POST /BackOffice/MonthEndProcess?handler=LockSubjects (etc.)
        // The anti-forgery token is sent in the RequestVerificationToken header.

        public IActionResult OnPostLockSubjects()
        {
            return RunStep("Lock Subjects", bll => bll.LockSubjects());
        }

        public IActionResult OnPostLockLinks()
        {
            return RunStep("Lock Links", bll => bll.LockLinks());
        }

        public IActionResult OnPostClearErrors()
        {
            return RunStep("Clear Error List", bll => bll.ClearErrors());
        }

        public IActionResult OnPostTerminateTMTAContracts()
        {
            return RunStep("Terminate TM/TA Contracts", bll => bll.TerminateTMTAContracts());
        }

        private IActionResult RunStep(string stepName, Func<MonthEndBLL, bool> step)
        {
            if (!_stepLock.Wait(0))
            {
                return Result(false, "Another month end step is already running. Please wait and try again.");
            }

            try
            {
                _logger.LogInformation("Month end step '{Step}' started by {User}.",
                    stepName, User.Identity?.Name);

                var monthEndBLL = new MonthEndBLL(_configuration);
                bool succeeded = step(monthEndBLL);

                _logger.LogInformation("Month end step '{Step}' finished. Success: {Success}.",
                    stepName, succeeded);

                return Result(succeeded, succeeded ? "Done." : "Error!");
            }
            catch (NotImplementedException)
            {
                return Result(false, "This step is not set up yet.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Month end step '{Step}' failed.", stepName);
                return Result(false, "Error!");
            }
            finally
            {
                _stepLock.Release();
            }
        }

        private static JsonResult Result(bool success, string message)
        {
            return new JsonResult(new { success, message });
        }
    }
}