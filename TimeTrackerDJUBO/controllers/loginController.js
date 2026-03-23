angular.module('timeTrackerApp')
  .controller('loginController', ['$scope', '$http', '$location', function($scope, $http, $location) {
    $scope.username = '';
    $scope.password = '';
    $scope.loginError = false;

    $scope.login = function() {
      $http.post('http://127.0.0.1:8000/api/token/', {
        username: $scope.username,
        password: $scope.password
      }).then(function(response) {
        localStorage.setItem('access_token', response.data.access);
        $location.path('/dashboard'); // ya jo bhi aapka dashboard route hai
      }).catch(function() {
        $scope.loginError = true;
      });
    };
  }]);
