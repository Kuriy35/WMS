namespace WarehouseSystem.Application.Common;

public static class AppConstants
{
    public static class Roles
    {
        public const string Admin = "admin";
        public const string Accountant = "accountant";
        public const string Storekeeper = "storekeeper";
        public const string AdminAccountant = "admin,accountant";
        public const string AdminAccountantStorekeeper = "admin,accountant,storekeeper";
        public const string AccountantStorekeeper = "accountant,storekeeper";
        public const string AdminStorekeeper = "admin,storekeeper";
    }

    public static class ProductStatus
    {
        public const string Expired = "Expired";
        public const string Low = "Low";
        public const string Ok = "OK";
    }

    public static class InitStages
    {
        public const string Idle = "Idle-Stage";
        public const string Starting = "Starting-Stage";
        public const string Completed = "Completed-Stage";
        public const string Failed = "Failed-Stage";
    }
}
