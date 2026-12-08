from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

User = get_user_model()

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    class Meta:
        model = User
        fields = ("id", "email", "phone_number", "password")
        read_only_fields = ("id",)
    def validate_email(self, value):
        return value.strip().lower()
    def create(self, validated_data):
        email = validated_data["email"]
        return User.objects.create_user(username=email, email=email, phone_number=validated_data["phone_number"], password=validated_data["password"], role=User.Role.STUDENT)

class UserSerializer(serializers.ModelSerializer):
    # Match the UI's administrator check to the backend's actual permissions.
    is_admin = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "email", "phone_number", "first_name", "last_name", "role", "is_admin", "is_email_verified", "is_phone_verified")
        read_only_fields = fields

    def get_is_admin(self, obj):
        return bool(obj.is_staff or obj.role == User.Role.ADMIN)


class ProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("first_name", "last_name", "phone_number")
