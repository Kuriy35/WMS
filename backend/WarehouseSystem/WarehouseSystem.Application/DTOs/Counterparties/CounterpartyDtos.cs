namespace WarehouseSystem.Application.DTOs.Counterparties;

public record CounterpartyResponse(int Id, string Name, string Type, string? ContactPerson, string? Phone, string? Email, string? Address);
public record CreateCounterpartyRequest(string Name, string Type, string? ContactPerson, string? Phone, string? Email, string? Address);
public record UpdateCounterpartyRequest(string Name, string Type, string? ContactPerson, string? Phone, string? Email, string? Address);
