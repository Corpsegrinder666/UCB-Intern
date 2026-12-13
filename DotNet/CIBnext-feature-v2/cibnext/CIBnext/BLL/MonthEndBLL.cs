using CIBnext.DAL;
using Microsoft.Extensions.Configuration;

namespace CIBnext.BLL
{
    public class MonthEndBLL
    {
        private readonly MonthEndDAL dal;

        public MonthEndBLL(IConfiguration configuration)
        {
            dal = new MonthEndDAL(configuration);
        }

        public bool LockSubjects()
        {
            return dal.UpdateSubjectsToLock();
        }

        public bool LockLinks()
        {
            return dal.UpdateLinksToLock();
        }

        public bool ClearErrors()
        {
            return dal.TruncateErrorTables();
        }

        public bool TerminateTMTAContracts()
        {
            return dal.UpdateTMTAContractsToTerminate();
        }
    }
}