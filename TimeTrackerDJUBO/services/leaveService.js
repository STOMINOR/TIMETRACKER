angular.module('timeTrackerApp')
  .service('leaveService', function() {
    var STORAGE_KEY = 'leaveRequests';

    function getLeaves() {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    }
    function saveLeaves(leaves) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(leaves));
    }

    this.applyLeave = function(leaveObj) {
      var leaves = getLeaves();
      leaves.push(leaveObj);
      saveLeaves(leaves);
    };

    this.getLeavesForUser = function(username) {
      return getLeaves().filter(function(l) { return l.username === username; });
    };

    this.getAllLeaves = function() {
      return getLeaves();
    };

    this.updateLeaveStatus = function(leaveId, status) {
      var leaves = getLeaves();
      var leave = leaves.find(function(l) { return l.id === leaveId; });
      if (leave) leave.status = status;
      saveLeaves(leaves);
    };
  });