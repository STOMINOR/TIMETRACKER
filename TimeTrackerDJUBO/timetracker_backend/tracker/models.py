from django.db import models

# Create your models here.

class User(models.Model):
    username = models.CharField(max_length=100, unique=True)
    password = models.CharField(max_length=100)
    role = models.CharField(max_length=20)  # 'admin' or 'employee'

class Attendance(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    date = models.DateField()
    check_in = models.TimeField(null=True, blank=True)
    check_out = models.TimeField(null=True, blank=True)
    breaks = models.JSONField(default=list)  # List of breaks
    duration = models.CharField(max_length=10, blank=True)
    project = models.CharField(max_length=100, blank=True)
    is_billable = models.BooleanField(default=False)
