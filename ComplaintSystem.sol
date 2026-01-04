// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract ComplaintSystem {
    enum Status { Submitted, UnderReview, Resolved }

    struct Complaint {
        uint256 complaintId;
        string complaintText;
        Status status;
        address student;
    }

    mapping(uint256 => Complaint) public complaints;
    uint256 public nextId;
    address public owner;

    event ComplaintSubmitted(uint256 id, string text, address student);
    event StatusUpdated(uint256 id, Status newStatus);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function submitComplaint(string memory _complaintText) public {
        complaints[nextId] = Complaint(nextId, _complaintText, Status.Submitted, msg.sender);
        emit ComplaintSubmitted(nextId, _complaintText, msg.sender);
        nextId++;
    }

    function updateComplaintStatus(uint256 _id, uint8 _status) public onlyOwner {
        require(_id < nextId, "Invalid complaint ID");
        require(_status <= uint8(Status.Resolved), "Invalid status value");
        
        complaints[_id].status = Status(_status);
        emit StatusUpdated(_id, Status(_status));
    }

    function transferOwnership(address _newOwner) public onlyOwner {
        require(_newOwner != address(0), "Invalid address");
        owner = _newOwner;
    }
}
