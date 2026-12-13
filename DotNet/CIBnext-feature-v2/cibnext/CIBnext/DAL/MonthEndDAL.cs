using Microsoft.Extensions.Configuration;
using NLog;
using Oracle.ManagedDataAccess.Client;
using System;
using System.Data;

namespace CIBnext.DAL
{
    public class MonthEndDAL
    {
        private static readonly Logger _logger = LogManager.GetLogger("MonthEndDAL");

        private readonly IConfiguration _configuration;

        public MonthEndDAL(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        internal bool UpdateSubjectsToLock()
        {
            return RunProcedure("PKG_MTH_END.SP_LOCK_SUBJECTS");
        }

        internal bool UpdateLinksToLock()
        {
            return RunProcedure("PKG_MTH_END.SP_LOCK_LINKS");
        }

        internal bool TruncateErrorTables()
        {
            return RunProcedure("PKG_MTH_END.SP_CLEAR_ERROR_LIST");
        }

        internal bool UpdateTMTAContractsToTerminate()
        {
            return RunProcedure("PKG_MTH_END.SP_TERMINATE_TMTA_CONTRACTS");
        }

        // The four steps only differ by the stored procedure name.
        private bool RunProcedure(string procedureName)
        {
            try
            {
                // Same connection string the old WebConfig.UcibConnectionString used.
                // Use the same key/lookup that your other DAL classes use.
                string connectionString = _configuration.GetConnectionString("UcibConnectionString");

                using (OracleConnection connection = new OracleConnection(connectionString))
                using (OracleCommand com = new OracleCommand(procedureName, connection))
                {
                    com.CommandType = CommandType.StoredProcedure;
                    connection.Open();
                    com.ExecuteNonQuery();
                }
            }
            catch (Exception ex)
            {
                _logger.Error(ex, "Month end procedure {Procedure} failed.", procedureName);
                return false;
            }
            return true;
        }
    }
}